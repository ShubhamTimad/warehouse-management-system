import React, {useState} from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  TextInputProps,
  TouchableOpacity,
} from 'react-native';
  
import EyeIcon from '../../assets/icons/eye-outline.svg';
import EyeOffIcon from '../../assets/icons/eye-off-outline.svg';

import {
  Colors,
  Radius,
  Spacing,
  Typography,
} from '../../constants';

interface Props extends TextInputProps {
  label?: string;
}

const PasswordInput: React.FC<Props> = ({label, ...props}) => {
  const [secure, setSecure] = useState(true);

  return (
    <View style={styles.container}>
      {label && (
        <Text style={styles.label}>
          {label}
        </Text>
      )}

      <View style={styles.inputContainer}>
        <TextInput
          {...props}
          secureTextEntry={secure}
          placeholderTextColor={Colors.placeholder}
          style={styles.input}
        />

        <TouchableOpacity
          onPress={() => setSecure(!secure)}
          style={styles.iconContainer}>
          {secure ? (
            <EyeOffIcon
              width={22}
              height={22}
            />
          ) : (
            <EyeIcon
              width={22}
              height={22}
            />
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
};

export default PasswordInput;

const styles = StyleSheet.create({
  container: {
    marginBottom: Spacing.md,
  },

  label: {
    marginBottom: 8,
    color: Colors.text,
    ...Typography.caption,
  },

  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    height: Spacing.inputHeight,
    borderRadius: Radius.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    backgroundColor: Colors.white,
    paddingHorizontal: 16,
  },

  input: {
    flex: 1,
    color: Colors.text,
    ...Typography.body,
  },

  iconContainer: {
    width: 24,
    height: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
});