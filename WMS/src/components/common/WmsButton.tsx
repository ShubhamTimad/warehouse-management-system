import React from 'react';
import {
    ActivityIndicator,
    StyleSheet,
    Text,
    TextStyle,
    TouchableOpacity,
    ViewStyle,
} from 'react-native';

import {
    Colors,
    Radius,
    Shadows,
    Spacing,
    Typography,
} from '../../constants';

interface WmsButtonProps {
    title: string;
    onPress: () => void;
    loading?: boolean;
    disabled?: boolean;
    style?: ViewStyle;
    textStyle?: TextStyle;
}

const WmsButton: React.FC<WmsButtonProps> = ({
    title,
    onPress,
    loading = false,
    disabled = false,
    style,
    textStyle,
}) => {
    const isDisabled = disabled || loading;

    return (
        <TouchableOpacity
            activeOpacity={0.8}
            disabled={isDisabled}
            onPress={onPress}
            style={[
                styles.button,
                isDisabled && styles.disabledButton,
                style,
            ]}
        >
            {loading ? (
                <ActivityIndicator
                    color={Colors.white}
                    size="small"
                />
            ) : (
                <Text style={[styles.buttonText, textStyle]}>
                    {title}
                </Text>
            )}
        </TouchableOpacity>
    );
};

export default WmsButton;

const styles = StyleSheet.create({
    button: {
        height: Spacing.buttonHeight,
        width: '100%',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: Colors.primary,
        borderRadius: Radius.lg,
        ...Shadows.button,
    },

    disabledButton: {
        backgroundColor: Colors.disabled,
    },

    buttonText: {
        color: Colors.white,
        ...Typography.button,
    },
});