import BodyText from '@/components/BodyText';
import Fonts from '@/constants/Fonts';
import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';

type AddFieldProps = {
  placeholder: string;
  onAdd: (title: string) => void;
  autoFocus?: boolean;
};

export default function AddField({
  placeholder,
  onAdd,
  autoFocus,
}: AddFieldProps) {
  const [title, setTitle] = useState('');

  const add = () => {
    if (!title.trim()) {
      return;
    }

    setTitle('');
    onAdd(title.trim());
  };

  return (
    <View style={styles.container}>
      <TextInput
        value={title}
        onChangeText={setTitle}
        onSubmitEditing={add}
        style={styles.input}
        placeholder={placeholder}
        placeholderTextColor="#666F76"
        maxLength={20}
        autoFocus={autoFocus}
        returnKeyType="done"
      />

      <Pressable style={styles.addBtn} onPress={add}>
        <BodyText>Add</BodyText>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  input: {
    flex: 1,
    borderBottomWidth: 1,
    borderBottomColor: '#343B42',
    color: '#D0D5DD',
    fontFamily: Fonts.Inter700,
  },
  addBtn: {
    backgroundColor: '#5AA4FE',
    borderRadius: 8,
    paddingVertical: 8,
    paddingHorizontal: 16,
  },
});
