import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Platform } from 'react-native';
import { Icon } from '../../../components/common/Icon';
import { colors, typography } from '../../../theme';
import { IOrganizationMenuItem } from '../constants/organizationMenu.constants';

interface OrganizationBottomTabBarProps {
  activeTab: string;
  primaryMenus: IOrganizationMenuItem[];
  onSelectTab: (tabCode: string) => void;
}

export const OrganizationBottomTabBar: React.FC<OrganizationBottomTabBarProps> = ({
  activeTab,
  primaryMenus,
  onSelectTab,
}) => {
  return (
    <View style={styles.container}>
      {/* Agency Primary Menus (isMore: 0, isOrganization: 1) */}
      {primaryMenus.map(menu => {
        const isActive = activeTab === menu.code;
        return (
          <TouchableOpacity
            key={`agency-tab-${menu.code}`}
            style={styles.tabItem}
            activeOpacity={0.7}
            onPress={() => onSelectTab(menu.code)}
          >
            {isActive && <View style={styles.activeTopBar} />}
            <View style={styles.iconWrapper}>
              <Icon
                name={menu.icon}
                size={24}
                strokeWidth={isActive ? 2.25 : 1.75}
                color={isActive ? colors.primary : colors.gray400}
              />
            </View>
            <Text
              style={[
                styles.tabLabel,
                isActive ? styles.activeTabLabel : styles.inactiveTabLabel,
              ]}
              numberOfLines={1}
            >
              {menu.name}
            </Text>
          </TouchableOpacity>
        );
      })}

      {/* More Tab */}
      <TouchableOpacity
        key="agency-tab-more"
        style={styles.tabItem}
        activeOpacity={0.7}
        onPress={() => onSelectTab('MORE')}
      >
        {activeTab === 'MORE' && <View style={styles.activeTopBar} />}
        <View style={styles.iconWrapper}>
          <Icon
            name="grid"
            size={24}
            strokeWidth={activeTab === 'MORE' ? 2.25 : 1.75}
            color={activeTab === 'MORE' ? colors.primary : colors.gray400}
          />
        </View>
        <Text
          style={[
            styles.tabLabel,
            activeTab === 'MORE' ? styles.activeTabLabel : styles.inactiveTabLabel,
          ]}
          numberOfLines={1}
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
    height: Platform.OS === 'ios' ? 88 : 74,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
    paddingBottom: Platform.OS === 'ios' ? 20 : 10,
    paddingTop: 6,
    paddingHorizontal: 4,
    justifyContent: 'space-around',
    alignItems: 'center',
    elevation: 10,
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: -3 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
  },
  tabItem: {
    flex: 1,
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  activeTopBar: {
    position: 'absolute',
    top: -6,
    width: 28,
    height: 3,
    borderRadius: 2,
    backgroundColor: colors.primary,
  },
  iconWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabLabel: {
    ...typography.caption,
    fontSize: 12,
    marginTop: 4,
    fontWeight: '500',
  },
  activeTabLabel: {
    color: colors.primary,
    fontWeight: '700',
  },
  inactiveTabLabel: {
    color: colors.gray400,
  },
});
