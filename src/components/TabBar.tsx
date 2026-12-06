import React, {useMemo} from 'react';
import {View, Text, StyleSheet, TouchableOpacity} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {t} from '../i18n';
import type {StringKey} from '../i18n';
import type {RootStackParamList} from '../App';
import Icon from './Icon';
import type {IconName} from './Icon';
import {fonts, radius, useTheme} from '../theme';
import type {Palette} from '../theme';

export type TabName = 'Home' | 'Files' | 'Settings';

const TABS: Array<{name: TabName; icon: IconName; label: StringKey}> = [
  {name: 'Home', icon: 'scan', label: 'scan'},
  {name: 'Files', icon: 'folder', label: 'filesAndProjects'},
  {name: 'Settings', icon: 'settings', label: 'settings'},
];

/**
 * Barra in basso con le tre sezioni principali. Usa lo stack esistente, senza
 * nuove dipendenze: la home resta sempre in fondo e sopra c'è al massimo una
 * sezione, così il tasto Indietro di Android riporta sempre alla home.
 */
export default function TabBar({current}: {current: TabName}) {
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const theme = useTheme();
  const styles = useMemo(() => makeStyles(theme), [theme]);

  const go = (target: TabName) => {
    if (target === current) {
      return;
    }
    if (target === 'Home') {
      navigation.popTo('Home');
    } else if (current === 'Home') {
      navigation.navigate(target);
    } else {
      navigation.replace(target);
    }
  };

  return (
    <View style={styles.bar} accessibilityRole="tablist">
      {TABS.map(tab => {
        const selected = tab.name === current;
        return (
          <TouchableOpacity
            key={tab.name}
            style={styles.tab}
            onPress={() => go(tab.name)}
            accessibilityRole="tab"
            accessibilityState={{selected}}
            accessibilityLabel={t(tab.label)}>
            <Icon
              name={tab.icon}
              color={selected ? theme.primary : theme.textMuted}
            />
            <Text
              style={[styles.label, selected && styles.selected]}
              numberOfLines={1}>
              {t(tab.label)}
            </Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const makeStyles = (theme: Palette) =>
  StyleSheet.create({
    // Barra "sospesa" con angoli arrotondati, come nel mockup retrofuturismo.
    bar: {
      flexDirection: 'row',
      marginHorizontal: 16,
      marginBottom: 12,
      borderRadius: radius.large,
      borderWidth: 1,
      borderColor: theme.border,
      backgroundColor: theme.surface,
      paddingVertical: 6,
    },
    tab: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      minHeight: 52,
      gap: 3,
    },
    label: {fontSize: 11, color: theme.textMuted, fontFamily: fonts.regular},
    selected: {color: theme.primary, fontFamily: fonts.bold},
  });
