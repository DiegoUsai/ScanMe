package com.scanmeapp

import android.app.job.JobInfo
import android.app.job.JobParameters
import android.app.job.JobScheduler
import android.app.job.JobService
import android.content.ComponentName
import android.content.Context
import android.net.Uri
import androidx.core.content.FileProvider
import java.io.File
import kotlin.concurrent.thread

/**
 * Copie temporanee dei documenti condivisi (progetto "Temp").
 *
 * Ogni copia sta in una cartella privata `files/temp/<scadenza>-<casuale>/`,
 * dove la scadenza è in millisecondi: chi cancella non ha bisogno di altri
 * dati. Non si usa la cache, che Android può svuotare prima della scadenza.
 */
object TempStore {
    private const val CLEANUP_JOB_ID = 4001
    /** Margine entro cui Android esegue la pulizia dopo la scadenza. */
    private const val CLEANUP_WINDOW_MS = 15 * 60 * 1000L

    private fun root(context: Context) = File(context.filesDir, "temp")

    private fun entries(context: Context): List<File> =
        root(context).listFiles()?.toList() ?: emptyList()

    /** Scadenza scritta nel nome; una cartella senza scadenza è già scaduta. */
    private fun expiryOf(dir: File): Long =
        dir.name.substringBefore('-').toLongOrNull() ?: 0L

    fun deleteExpired(context: Context) {
        val now = System.currentTimeMillis()
        entries(context).filter { expiryOf(it) <= now }.forEach { it.deleteRecursively() }
    }

    /** Programma la pulizia alla prossima scadenza, anche ad app chiusa. */
    fun scheduleNext(context: Context) {
        val next = entries(context).minOfOrNull { expiryOf(it) } ?: return
        val delay = maxOf(0L, next - System.currentTimeMillis())
        val job = JobInfo.Builder(
            CLEANUP_JOB_ID, ComponentName(context, TempCleanupService::class.java)
        )
            .setMinimumLatency(delay)
            .setOverrideDeadline(delay + CLEANUP_WINDOW_MS)
            .build()
        context.getSystemService(JobScheduler::class.java)?.schedule(job)
    }

    /**
     * URI da passare a un'altra app: i file privati passano dal FileProvider,
     * che espone solo la cartella delle copie temporanee.
     */
    fun shareableUri(context: Context, uri: String): Uri {
        val parsed = Uri.parse(uri)
        if (parsed.scheme != "file") return parsed
        val path = parsed.path ?: throw IllegalArgumentException("Invalid file URI")
        return FileProvider.getUriForFile(context, "${context.packageName}.temp", File(path))
    }
}

/** Cancella le copie scadute quando l'app non è aperta. */
class TempCleanupService : JobService() {
    override fun onStartJob(params: JobParameters): Boolean {
        thread {
            try {
                TempStore.deleteExpired(this)
            } finally {
                jobFinished(params, false)
                TempStore.scheduleNext(this)
            }
        }
        return true
    }

    override fun onStopJob(params: JobParameters): Boolean = true
}
