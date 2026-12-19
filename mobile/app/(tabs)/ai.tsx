import React, { useEffect, useRef, useState } from 'react';
import {
  Animated,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../../src/theme/colors';
import { Screen } from '../../src/components/ui/Screen';
import { Card } from '../../src/components/ui/Card';
import { Button } from '../../src/components/ui/Button';
import api, { getApiErrorMessage } from '../../src/services/api';
import { getTodayISO } from '../../src/utils/nutrition';
import { errorHaptic, lightImpact, mediumImpact, successHaptic } from '../../src/utils/haptics';

const SUGGESTED_PROMPTS = [
  { text: 'Analyze my nutrition today.', icon: 'analytics-outline' as const },
  { text: 'What nutrients am I missing?', icon: 'nutrition-outline' as const },
  { text: 'Suggest a healthy dinner.', icon: 'restaurant-outline' as const },
  { text: 'How can I increase my protein intake?', icon: 'barbell-outline' as const },
  { text: 'Analyze my added sugar intake.', icon: 'cafe-outline' as const },
  { text: 'I ate roti with chicken palak salan.', icon: 'sparkles-outline' as const },
];

interface ChatMessage {
  _id?: string;
  role: 'user' | 'model';
  content: string;
}

function FormattedText({ text, isUser }: { text: string; isUser: boolean }) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return (
    <Text style={isUser ? styles.userText : styles.aiText}>
      {parts.map((part, idx) => {
        if (part.startsWith('**') && part.endsWith('**')) {
          return (
            <Text key={idx} style={styles.boldText}>
              {part.slice(2, -2)}
            </Text>
          );
        }
        return <Text key={idx}>{part}</Text>;
      })}
    </Text>
  );
}

function AnimatedBubble({ message }: { message: ChatMessage }) {
  const fade = useRef(new Animated.Value(0)).current;
  const slide = useRef(new Animated.Value(8)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fade, { toValue: 1, duration: 220, useNativeDriver: true }),
      Animated.spring(slide, { toValue: 0, useNativeDriver: true, speed: 24, bounciness: 5 }),
    ]).start();
  }, [fade, slide]);

  const isUser = message.role === 'user';
  return (
    <Animated.View
      style={[
        styles.msgRow,
        isUser ? styles.msgRowUser : styles.msgRowAi,
        { opacity: fade, transform: [{ translateY: slide }] },
      ]}
    >
      {!isUser ? (
        <View style={styles.botAvatar}>
          <Ionicons name="sparkles" size={14} color={COLORS.mint} />
        </View>
      ) : null}
      <View style={[styles.bubble, isUser ? styles.userBubble : styles.aiBubble]}>
        <FormattedText text={message.content} isUser={isUser} />
      </View>
    </Animated.View>
  );
}

function TypingIndicator() {
  const pulse = useRef(new Animated.Value(0.4)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 550, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0.4, duration: 550, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);

  return (
    <View style={[styles.msgRow, styles.msgRowAi]}>
      <View style={styles.botAvatar}>
        <Ionicons name="sparkles" size={14} color={COLORS.mint} />
      </View>
      <Animated.View style={[styles.bubble, styles.aiBubble, { opacity: pulse }]}>
        <Text style={styles.typingText}>NutriAI is analyzing your nutrition...</Text>
      </Animated.View>
    </View>
  );
}

export default function NutriAIScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const scrollRef = useRef<React.ElementRef<typeof ScrollView>>(null);

  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [pendingAction, setPendingAction] = useState<{ summary: string } | null>(null);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [historyOpen, setHistoryOpen] = useState(false);

  const statusQuery = useQuery({
    queryKey: ['ai-status'],
    queryFn: async () => (await api.get('/ai/status')).data,
  });

  const historyQuery = useQuery({
    queryKey: ['ai-conversations'],
    queryFn: async () => (await api.get('/ai/conversations')).data,
  });

  useEffect(() => {
    const timer = setTimeout(() => {
      scrollRef.current?.scrollToEnd({ animated: true });
    }, 80);
    return () => clearTimeout(timer);
  }, [messages.length, sending, pendingAction]);

  const sendMessage = async (override?: string) => {
    const text = (override ?? input).trim();
    if (!text || sending) return;
    lightImpact();
    setError('');
    if (!override) setInput('');
    setMessages((prev) => [...prev, { role: 'user', content: text }]);
    setSending(true);
    try {
      const { data } = await api.post('/ai/chat', {
        message: text,
        conversationId: activeId,
        date: getTodayISO(),
      });
      const conv = data.conversation;
      setActiveId(conv._id);
      setMessages(conv.messages || []);
      setPendingAction(conv.pendingAction || null);
      queryClient.invalidateQueries({ queryKey: ['ai-conversations'] });
      if (data.executed) {
        successHaptic();
        queryClient.invalidateQueries({ queryKey: ['daily'] });
        queryClient.invalidateQueries({ queryKey: ['water'] });
        queryClient.invalidateQueries({ queryKey: ['insights'] });
      } else {
        lightImpact();
      }
    } catch (err) {
      errorHaptic();
      setError(getApiErrorMessage(err));
    } finally {
      setSending(false);
    }
  };

  const confirmAction = async () => {
    if (!activeId || sending) return;
    mediumImpact();
    setSending(true);
    try {
      const { data } = await api.post(`/ai/conversations/${activeId}/confirm`);
      setMessages(data.conversation?.messages || []);
      setPendingAction(null);
      successHaptic();
      queryClient.invalidateQueries({ queryKey: ['daily'] });
      queryClient.invalidateQueries({ queryKey: ['water'] });
      queryClient.invalidateQueries({ queryKey: ['insights'] });
    } catch (err) {
      errorHaptic();
      setError(getApiErrorMessage(err));
    } finally {
      setSending(false);
    }
  };

  const cancelAction = async () => {
    if (!activeId || sending) return;
    lightImpact();
    setSending(true);
    try {
      const { data } = await api.post(`/ai/conversations/${activeId}/cancel`);
      setMessages(data.conversation?.messages || []);
      setPendingAction(null);
    } catch (err) {
      errorHaptic();
      setError(getApiErrorMessage(err));
    } finally {
      setSending(false);
    }
  };

  const loadConversation = async (id: string) => {
    lightImpact();
    setHistoryOpen(false);
    const { data } = await api.get(`/ai/conversations/${id}`);
    setActiveId(id);
    setMessages(data.conversation?.messages || []);
    setPendingAction(data.conversation?.pendingAction || null);
  };

  const deleteConversation = async (id: string) => {
    lightImpact();
    await api.delete(`/ai/conversations/${id}`);
    if (activeId === id) {
      setActiveId(null);
      setMessages([]);
      setPendingAction(null);
    }
    queryClient.invalidateQueries({ queryKey: ['ai-conversations'] });
  };

  const conversations = historyQuery.data?.conversations || [];

  return (
    <Screen scroll={false} contentContainerStyle={styles.wrap}>
      {/* Top Toolbar */}
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <View style={styles.titleIcon}>
            <Ionicons name="sparkles" size={18} color={COLORS.accentDark} />
          </View>
          <View>
            <Text style={styles.title}>NutriAI</Text>
            <Text style={styles.sub}>{statusQuery.data?.model || 'gemini-3.5-flash-lite'} • English</Text>
          </View>
        </View>
        <View style={styles.headerBtns}>
          <Pressable
            onPress={() => { lightImpact(); setHistoryOpen(true); }}
            style={styles.pillBtn}
          >
            <Ionicons name="time-outline" size={16} color={COLORS.text} />
            <Text style={styles.pillText}>{conversations.length}</Text>
          </Pressable>
          <Pressable
            onPress={() => { lightImpact(); router.push('/ai-photo'); }}
            style={styles.pillBtn}
          >
            <Ionicons name="camera-outline" size={16} color={COLORS.mint} />
            <Text style={styles.pillText}>Photo</Text>
          </Pressable>
          <Pressable
            onPress={() => {
              lightImpact();
              setActiveId(null);
              setMessages([]);
              setPendingAction(null);
              setError('');
            }}
            style={styles.pillBtn}
          >
            <Ionicons name="add" size={16} color={COLORS.mint} />
            <Text style={styles.pillText}>New</Text>
          </Pressable>
        </View>
      </View>

      {statusQuery.data && !statusQuery.data.configured ? (
        <Card style={styles.warnCard}>
          <Text style={styles.warnText}>GEMINI_API_KEY is not configured on the backend server.</Text>
        </Card>
      ) : null}

      {/* Chat Messages */}
      <ScrollView
        ref={scrollRef}
        style={styles.chatScroll}
        contentContainerStyle={styles.chatContent}
        showsVerticalScrollIndicator={false}
      >
        {messages.length === 0 ? (
          <View style={styles.emptyWrap}>
            <Card style={styles.heroCard}>
              <View style={styles.heroIcon}>
                <Ionicons name="sparkles" size={24} color={COLORS.accent} />
              </View>
              <Text style={styles.emptyTitle}>Your Personal Nutrition Assistant</Text>
              <Text style={styles.emptySub}>
                Ask about today’s intake, missing nutrients, added sugar, or tell me what you ate (including homemade dishes or meal photos).
              </Text>
            </Card>

            <Text style={styles.sectionLabel}>Suggested Prompts</Text>
            <View style={styles.promptWrap}>
              {SUGGESTED_PROMPTS.map((p) => (
                <Pressable
                  key={p.text}
                  onPress={() => sendMessage(p.text)}
                  style={({ pressed }) => [styles.promptChip, pressed && styles.promptPressed]}
                >
                  <Ionicons name={p.icon} size={14} color={COLORS.mint} />
                  <Text style={styles.promptText}>{p.text}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        ) : (
          messages.map((m, idx) => <AnimatedBubble key={m._id || `msg-${idx}`} message={m} />)
        )}
        {sending ? <TypingIndicator /> : null}
      </ScrollView>

      {/* Pending Action Confirmation Card */}
      {pendingAction ? (
        <Card style={styles.confirmCard}>
          <View style={styles.confirmHeader}>
            <Ionicons name="shield-checkmark" size={18} color={COLORS.mint} />
            <Text style={styles.confirmTitle}>Confirm Action</Text>
          </View>
          <Text style={styles.confirmBody}>{pendingAction.summary}</Text>
          <View style={styles.confirmBtns}>
            <Button title="Cancel" variant="secondary" onPress={cancelAction} style={styles.flex1} />
            <Button title="Confirm" onPress={confirmAction} style={styles.flex1} />
          </View>
        </Card>
      ) : null}

      {error ? <Text style={styles.errorText}>{error}</Text> : null}

      {/* Composer */}
      <View style={styles.inputRow}>
        <TextInput
          value={input}
          onChangeText={setInput}
          placeholder="Ask NutriAI or log a meal..."
          placeholderTextColor="rgba(154,168,163,0.55)"
          style={styles.input}
          multiline
        />
        <Pressable
          onPress={() => sendMessage()}
          style={({ pressed }) => [
            styles.sendBtn,
            (!input.trim() || sending) && styles.sendDisabled,
            pressed && styles.promptPressed,
          ]}
          disabled={!input.trim() || sending}
        >
          <Ionicons name="send" size={18} color={COLORS.accentDark} />
        </Pressable>
      </View>

      {/* Conversation History Modal */}
      <Modal visible={historyOpen} transparent animationType="slide" onRequestClose={() => setHistoryOpen(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Chat History</Text>
              <Pressable onPress={() => setHistoryOpen(false)} style={styles.closeBtn}>
                <Ionicons name="close" size={22} color={COLORS.text} />
              </Pressable>
            </View>
            <ScrollView contentContainerStyle={styles.modalList}>
              {conversations.length === 0 ? (
                <Text style={styles.emptySub}>No saved conversations yet.</Text>
              ) : (
                conversations.map((c: { _id: string; title: string }) => (
                  <Pressable
                    key={c._id}
                    onPress={() => loadConversation(c._id)}
                    style={[styles.histRow, activeId === c._id && styles.histRowActive]}
                  >
                    <Ionicons name="chatbubble-outline" size={15} color={COLORS.mint} />
                    <Text style={styles.histText} numberOfLines={1}>{c.title}</Text>
                    <Pressable onPress={() => deleteConversation(c._id)} hitSlop={8}>
                      <Ionicons name="trash-outline" size={16} color={COLORS.danger} />
                    </Pressable>
                  </Pressable>
                ))
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </Screen>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, padding: 14, gap: 10 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  titleIcon: { width: 36, height: 36, borderRadius: 12, backgroundColor: COLORS.accent, alignItems: 'center', justifyContent: 'center' },
  title: { color: COLORS.text, fontSize: 20, fontWeight: '800' },
  sub: { color: COLORS.muted, fontSize: 11 },
  headerBtns: { flexDirection: 'row', gap: 6 },
  pillBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: COLORS.card, borderRadius: 12, paddingHorizontal: 10, paddingVertical: 7, borderWidth: 1, borderColor: COLORS.border },
  pillText: { color: COLORS.mint, fontSize: 12, fontWeight: '700' },
  warnCard: { borderColor: COLORS.warn, backgroundColor: 'rgba(251,191,36,0.1)' },
  warnText: { color: COLORS.warn, fontSize: 12 },
  chatScroll: { flex: 1 },
  chatContent: { gap: 12, paddingBottom: 12 },
  emptyWrap: { gap: 14, paddingTop: 8 },
  heroCard: { alignItems: 'center', gap: 8, paddingVertical: 20, borderColor: COLORS.borderStrong },
  heroIcon: { width: 48, height: 48, borderRadius: 16, backgroundColor: 'rgba(55,201,137,0.15)', alignItems: 'center', justifyContent: 'center' },
  emptyTitle: { color: COLORS.text, fontSize: 16, fontWeight: '800', textAlign: 'center' },
  emptySub: { color: COLORS.muted, fontSize: 12, textAlign: 'center', lineHeight: 18 },
  sectionLabel: { color: COLORS.muted, fontSize: 12, fontWeight: '700', textTransform: 'uppercase' },
  promptWrap: { gap: 8 },
  promptChip: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: COLORS.card, borderWidth: 1, borderColor: COLORS.border, borderRadius: 14, paddingHorizontal: 14, paddingVertical: 11 },
  promptPressed: { opacity: 0.78, transform: [{ scale: 0.98 }] },
  promptText: { color: COLORS.text, fontSize: 13, fontWeight: '600', flex: 1 },
  msgRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  msgRowUser: { justifyContent: 'flex-end' },
  msgRowAi: { justifyContent: 'flex-start' },
  botAvatar: { width: 28, height: 28, borderRadius: 10, backgroundColor: 'rgba(55,201,137,0.16)', borderWidth: 1, borderColor: COLORS.borderStrong, alignItems: 'center', justifyContent: 'center' },
  bubble: { maxWidth: '82%', borderRadius: 18, paddingHorizontal: 14, paddingVertical: 11 },
  userBubble: { backgroundColor: COLORS.accent, borderBottomRightRadius: 4 },
  aiBubble: { backgroundColor: COLORS.card, borderWidth: 1, borderColor: COLORS.border, borderBottomLeftRadius: 4 },
  userText: { color: COLORS.accentDark, fontSize: 14, fontWeight: '600', lineHeight: 20 },
  aiText: { color: COLORS.text, fontSize: 14, lineHeight: 21 },
  boldText: { fontWeight: '800' },
  typingText: { color: COLORS.mint, fontSize: 13, fontStyle: 'italic' },
  confirmCard: { gap: 10, borderColor: COLORS.borderStrong, backgroundColor: 'rgba(55,201,137,0.12)' },
  confirmHeader: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  confirmTitle: { color: COLORS.mint, fontSize: 13, fontWeight: '800' },
  confirmBody: { color: COLORS.text, fontSize: 13, lineHeight: 18 },
  confirmBtns: { flexDirection: 'row', gap: 10 },
  flex1: { flex: 1 },
  errorText: { color: COLORS.danger, fontSize: 12 },
  inputRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  input: { flex: 1, backgroundColor: COLORS.card, borderWidth: 1, borderColor: COLORS.border, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 11, color: COLORS.text, maxHeight: 100, fontSize: 14 },
  sendBtn: { width: 46, height: 46, borderRadius: 16, backgroundColor: COLORS.accent, alignItems: 'center', justifyContent: 'center' },
  sendDisabled: { opacity: 0.45 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.65)', justifyContent: 'flex-end' },
  modalSheet: { backgroundColor: COLORS.secondary, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 18, maxHeight: '70%', borderTopWidth: 1, borderColor: COLORS.border },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  modalTitle: { color: COLORS.text, fontSize: 17, fontWeight: '800' },
  closeBtn: { padding: 4 },
  modalList: { gap: 8, paddingBottom: 20 },
  histRow: { flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: COLORS.card, padding: 12, borderRadius: 14, borderWidth: 1, borderColor: COLORS.border },
  histRowActive: { borderColor: COLORS.accent },
  histText: { color: COLORS.text, fontSize: 13, fontWeight: '600', flex: 1 },
});
