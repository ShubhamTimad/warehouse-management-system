import React, { ReactNode } from 'react';
import {
    Modal,
    Pressable,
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

interface WmsModalProps {
    visible: boolean;
    onClose?: () => void;
    children: ReactNode;
    style?: ViewStyle;
    closeOnBackdropPress?: boolean;
}

const WmsModal: React.FC<WmsModalProps> = ({
    visible,
    onClose,
    children,
    style,
    closeOnBackdropPress = true,
}) => {
    const handleBackdropPress = () => {
        if (closeOnBackdropPress) {
            onClose?.();
        }
    };

    return (
        <Modal
            visible={visible}
            transparent
            animationType="fade"
            onRequestClose={onClose}
        >
            <View style={styles.overlay}>
                <Pressable
                    style={StyleSheet.absoluteFill}
                    onPress={handleBackdropPress}
                />

                <View style={[styles.container, style]}>
                    {children}
                </View>
            </View>
        </Modal>
    );
};

export default WmsModal;

const styles = StyleSheet.create({
    overlay: {
        flex: 1,
        justifyContent: 'center',
        alignItems: 'center',
        padding: Spacing.screenPadding,
        backgroundColor: 'rgba(0, 0, 0, 0.5)',
    },

    container: {
        width: '100%',
        maxWidth: 500,
        backgroundColor: Colors.surface,
        borderRadius: Radius.lg,
        padding: Spacing.lg,
        ...Shadows.card,
    },
});
