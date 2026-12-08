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
            <View style={[styles.iconWrapper, isActive && styles.activeIconWrapper]}>
              <Icon
                name={menu.icon}
                size={20}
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
            {isActive && <View style={styles.activeIndicator} />}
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
        <View style={[styles.iconWrapper, activeTab === 'MORE' && styles.activeIconWrapper]}>
          <Icon
            name="grid"
            size={20}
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
        {activeTab === 'MORE' && <View style={styles.activeIndicator} />}
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    height: Platform.OS === 'ios' ? 78 : 64,
    backgroundColor: '#FFFFFF',
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
    paddingBottom: Platform.OS === 'ios' ? 16 : 6,
    paddingTop: 6,
    justifyContent: 'space-around',
    alignItems: 'center',
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 4,
    position: 'relative',
  },
  iconWrapper: {
    padding: 3,
    borderRadius: 8,
  },
  activeIconWrapper: {
    backgroundColor: '#EFF6FF',
  },
  tabLabel: {
    ...typography.caption,
    fontSize: 10.5,
    marginTop: 2,
    fontWeight: '500',
  },
  activeTabLabel: {
    color: colors.primary,
    fontWeight: '700',
  },
  inactiveTabLabel: {
    color: colors.gray400,
  },
  activeIndicator: {
    position: 'absolute',
    bottom: -4,
    width: 20,
    height: 3,
    borderRadius: 2,
    backgroundColor: colors.primary,
  },
});
