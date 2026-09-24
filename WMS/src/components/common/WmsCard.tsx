import React, { ReactNode } from 'react';
import {
    StyleProp,
    StyleSheet,
    View,
    ViewStyle,
} from 'react-native';

import {
    Colors,
    Radius,
    Shadows,
    Spacing,
} from '../../constants';

interface WmsCardProps {
    children: ReactNode;
    style?: StyleProp<ViewStyle>;
}

const WmsCard: React.FC<WmsCardProps> = ({
    children,
    style,
}) => {
    return (
        <View style={[styles.card, style]}>
            {children}
        </View>
    );
};

export default WmsCard;

const styles = StyleSheet.create({
    card: {
        backgroundColor: Colors.surface,
        borderRadius: Radius.lg,
        padding: Spacing.md,
        ...Shadows.card,
    },
});