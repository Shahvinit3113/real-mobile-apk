import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '../../../components/common/Icon';
import { colors, typography } from '../../../theme';
import { IMenuDisplayItem } from '../constants/menu.constants';

interface BottomTabBarProps {
  activeTab: string;
  primaryMenus: IMenuDisplayItem[];
  onSelectTab: (tabCode: string) => void;
}

export const BottomTabBar: React.FC<BottomTabBarProps> = ({
  activeTab,
  primaryMenus,
  onSelectTab,
}) => {
  const insets = useSafeAreaInsets();

  return (
    <View
      style={[
        styles.container,
        {
          paddingBottom: Math.max(insets.bottom, Platform.OS === 'ios' ? 16 : 8),
        },
      ]}
    >
      {/* Dynamic Primary Menus (isMore === 0) */}
      {primaryMenus.map(menu => {
        const isActive = activeTab === menu.code;
        return (
          <TouchableOpacity
            key={menu.code}
            onPress={() => onSelectTab(menu.code)}
            style={styles.tabItem}
            activeOpacity={0.7}
          >
            {isActive && <View style={styles.activeIndicator} />}
            <View style={styles.iconWrapper}>
              <Icon
                name={menu.icon}
                size={22}
                color={isActive ? colors.primary : colors.textMuted}
              />
            </View>
            <Text
              numberOfLines={1}
              style={[
                styles.tabLabel,
                isActive && styles.tabLabelActive,
              ]}
            >
              {menu.name}
            </Text>
          </TouchableOpacity>
        );
      })}

      {/* More Button (Switches to More screen) */}
      <TouchableOpacity
        onPress={() => onSelectTab('MORE')}
        style={styles.tabItem}
        activeOpacity={0.7}
      >
        {activeTab === 'MORE' && <View style={styles.activeIndicator} />}
        <View style={styles.iconWrapper}>
          <Icon
            name="more"
            size={22}
            color={activeTab === 'MORE' ? colors.primary : colors.textMuted}
          />
        </View>
        <Text
          numberOfLines={1}
          style={[
            styles.tabLabel,
            activeTab === 'MORE' && styles.tabLabelActive,
          ]}
        >
          More
        </Text>
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    backgroundColor: colors.white,
    borderTopWidth: 1,
    borderTopColor: colors.gray200,
    paddingTop: 8,
    paddingHorizontal: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 8,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 4,
  },
  iconWrapper: {
    height: 26,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 3,
  },
  tabLabel: {
    ...typography.caption,
    fontSize: 11,
    color: colors.textMuted,
    fontWeight: '500',
    textAlign: 'center',
  },
  tabLabelActive: {
    color: colors.primary,
    fontWeight: '700',
  },
  activeIndicator: {
    position: 'absolute',
    top: -8,
    width: 28,
    height: 3,
    borderRadius: 1.5,
    backgroundColor: colors.primary,
  },
});
