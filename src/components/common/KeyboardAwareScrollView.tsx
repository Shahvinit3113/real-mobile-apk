import React, { createContext, useContext, useRef, useState, useEffect, useCallback } from 'react';
import {
  ScrollView,
  ScrollViewProps,
  Keyboard,
  Platform,
  findNodeHandle,
  UIManager,
  EmitterSubscription,
} from 'react-native';

interface KeyboardAwareContextType {
  scrollToInput: (node: any, additionalOffset?: number) => void;
}

export const KeyboardAwareContext = createContext<KeyboardAwareContextType | null>(null);

export const useKeyboardAware = () => useContext(KeyboardAwareContext);

export interface KeyboardAwareScrollViewProps extends ScrollViewProps {
  extraHeight?: number;
}

export const KeyboardAwareScrollView = React.forwardRef<ScrollView, KeyboardAwareScrollViewProps>(
  ({ children, contentContainerStyle, extraHeight = 24, onLayout, onScroll, ...props }, ref) => {
    const internalScrollViewRef = useRef<ScrollView>(null);
    const scrollViewRef = (ref as React.RefObject<ScrollView>) || internalScrollViewRef;
    const [isKeyboardVisible, setIsKeyboardVisible] = useState(false);
    const scrollYRef = useRef<number>(0);
    const layoutHeightRef = useRef<number>(0);

    const scrollToInput = useCallback((node: any, additionalOffset: number = 20) => {
      if (!node || !scrollViewRef.current) return;

      setTimeout(() => {
        try {
          const scrollInstance = scrollViewRef.current as any;
          if (!scrollInstance) return;

          const nodeHandle = findNodeHandle(node);
          const innerHandle =
            scrollInstance.getInnerViewNode?.() || findNodeHandle(scrollInstance);

          if (nodeHandle && innerHandle) {
            UIManager.measureLayout(
              nodeHandle,
              innerHandle,
              () => {},
              (_left, top, _width, height) => {
                const currentY = scrollYRef.current;
                const visibleH = layoutHeightRef.current;

                if (visibleH > 0) {
                  const itemTop = top - currentY;
                  const itemBottom = itemTop + (height || 48);

                  // If element is already nicely visible in the visible area, DO NOT move
                  if (itemTop >= 10 && itemBottom <= visibleH - 10) {
                    return;
                  }

                  // If element is cut off or below the visible area, scroll just enough to reveal it
                  if (itemBottom > visibleH - 10) {
                    const scrollDelta = itemBottom - visibleH + additionalOffset;
                    scrollInstance.scrollTo?.({
                      y: Math.max(0, currentY + scrollDelta),
                      animated: true,
                    });
                    return;
                  }

                  // If element is scrolled above the visible area, scroll up gently to reveal it
                  if (itemTop < 10) {
                    scrollInstance.scrollTo?.({
                      y: Math.max(0, top - additionalOffset),
                      animated: true,
                    });
                    return;
                  }
                }
              }
            );
          }
        } catch {
          // ignore measurement errors safely
        }
      }, 100);
    }, [scrollViewRef]);

    useEffect(() => {
      const showEvent = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
      const hideEvent = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';

      const showSub: EmitterSubscription = Keyboard.addListener(showEvent, () => {
        setIsKeyboardVisible(true);
      });

      const hideSub: EmitterSubscription = Keyboard.addListener(hideEvent, () => {
        setIsKeyboardVisible(false);
      });

      return () => {
        showSub.remove();
        hideSub.remove();
      };
    }, []);

    return (
      <KeyboardAwareContext.Provider value={{ scrollToInput }}>
        <ScrollView
          ref={scrollViewRef}
          keyboardShouldPersistTaps="handled"
          scrollEventThrottle={16}
          onLayout={e => {
            layoutHeightRef.current = e.nativeEvent.layout.height;
            onLayout?.(e);
          }}
          onScroll={e => {
            scrollYRef.current = e.nativeEvent.contentOffset.y;
            onScroll?.(e);
          }}
          contentContainerStyle={[
            contentContainerStyle,
            isKeyboardVisible && { paddingBottom: extraHeight },
          ]}
          {...props}
        >
          {children}
        </ScrollView>
      </KeyboardAwareContext.Provider>
    );
  }
);

KeyboardAwareScrollView.displayName = 'KeyboardAwareScrollView';
