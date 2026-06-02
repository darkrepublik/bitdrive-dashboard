// ErrorBoundary.tsx
// Catches unhandled render errors and shows a recovery screen instead of a white-screen crash.

import React, { Component, ErrorInfo, ReactNode } from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';

interface Props {
  children: ReactNode;
  fallbackMessage?: string;
  onReset?: () => void;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('[ErrorBoundary] Uncaught render error:', error, errorInfo);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
  }

  handleReset = () => {
    this.setState({ hasError: false, error: null });
    this.props.onReset?.();
  };

  render() {
    if (this.state.hasError) {
      return (
        <View style={styles.container}>
          <MaterialCommunityIcons name="alert-decagram" size={56} color="#FF3D5A" />
          <Text style={styles.title}>Something Went Wrong</Text>
          <Text style={styles.message}>
            {this.props.fallbackMessage ||
              'An unexpected error occurred. Please restart the app.'}
          </Text>
          {this.state.error && (
            <Text style={styles.errorDetail}>
              {this.state.error.message}
            </Text>
          )}
          <Pressable style={styles.resetButton} onPress={this.handleReset}>
            <Text style={styles.resetText}>TRY AGAIN</Text>
          </Pressable>
        </View>
      );
    }

    return this.props.children;
  }
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0A0A0F',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
  },
  title: {
    fontFamily: 'Inter',
    fontSize: 18,
    fontWeight: '700',
    color: '#F0F0FF',
    marginTop: 16,
    letterSpacing: 0.5,
  },
  message: {
    fontFamily: 'Inter',
    fontSize: 13,
    color: '#8888AA',
    textAlign: 'center',
    marginTop: 8,
    lineHeight: 20,
  },
  errorDetail: {
    fontFamily: 'JetBrains Mono',
    fontSize: 10,
    color: '#FF3D5A',
    textAlign: 'center',
    marginTop: 12,
    backgroundColor: '#13131A',
    padding: 10,
    borderRadius: 8,
    overflow: 'hidden',
    maxWidth: '100%',
  },
  resetButton: {
    marginTop: 24,
    backgroundColor: '#6C63FF',
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 8,
  },
  resetText: {
    fontFamily: 'Inter',
    fontSize: 12,
    fontWeight: '700',
    color: '#F0F0FF',
    letterSpacing: 0.8,
  },
});
