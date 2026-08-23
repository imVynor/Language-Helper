import {MessageBubble} from '../MessageBubble';
import {getConversationMessageText} from '../../../utils/messageDisplay';

function collectTextNodes(node: any): string[] {
  if (node == null || typeof node === 'boolean') {
    return [];
  }

  if (typeof node === 'string' || typeof node === 'number') {
    return [String(node)];
  }

  const children = node.props?.children;
  if (Array.isArray(children)) {
    return children.flatMap(collectTextNodes);
  }

  return collectTextNodes(children);
}

describe('MessageBubble', () => {
  it('renders translated text inside the assistant bubble', () => {
    const element = MessageBubble({
      role: 'assistant',
      text: 'बहुत अच्छा! आज तुम्हारा दिन कैसा रहा?',
      translatedText: 'Very good! How was your day?',
    });

    const textNodes = collectTextNodes(element);
    expect(textNodes).toContain('Tutor');
    expect(textNodes).toContain('English');
    expect(textNodes).toContain('Very good! How was your day?');
  });

  it('does not render a translation block for English responses', () => {
    const element = MessageBubble({
      role: 'assistant',
      text: "That's great! How was your day?",
      translatedText: undefined,
    });

    const textNodes = collectTextNodes(element);
    expect(textNodes).not.toContain('English');
    expect(textNodes).not.toContain('Very good! How was your day?');
  });
});

describe('Conversation message display text', () => {
  it('romanizes Hindi text in romanized mode', () => {
    expect(getConversationMessageText('बहुत अच्छा! आज तुम्हारा दिन कैसा रहा?', 'hi', 'romanized')).toBe(
      'bahut achaa! aaj tumhaaraa din kaisaa rahaa?',
    );
  });

  it('preserves Devanagari text in devanagari mode', () => {
    expect(getConversationMessageText('बहुत अच्छा! आज तुम्हारा दिन कैसा रहा?', 'hi', 'devanagari')).toBe(
      'बहुत अच्छा! आज तुम्हारा दिन कैसा रहा?',
    );
  });

  it('does not romanize non-Hindi text', () => {
    expect(getConversationMessageText('Hello there!', 'en', 'romanized')).toBe('Hello there!');
  });
});