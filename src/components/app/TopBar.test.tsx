import { fireEvent, render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';

import { STORY_RING_SIZE } from './StoryAvatar';
import { TopBar, type Story } from './TopBar';

const STORIES: Story[] = [
  { id: 'me', handle: 'lince.rosso', initial: 'L', tone: 'neutral', mine: true, seen: true },
  { id: 's1', handle: 'volpe.viola', initial: 'V', tone: 'going', seen: false },
  { id: 's2', handle: 'orso.verde', initial: 'O', tone: 'going', seen: true },
];

const baseProps = {
  handle: 'lince.rosso',
  hasNews: false,
  stories: STORIES,
  chatUnread: 0,
  onOpenChat: jest.fn(),
  onOpenProfile: jest.fn(),
  onOpenNews: jest.fn(),
  onOpenFeedback: jest.fn(),
  onOpenStory: jest.fn(),
};

describe('TopBar: foto delle storie', () => {
  it('mostra la foto di chi ce l’ha visibile e l’iniziale per gli altri', async () => {
    const stories: Story[] = [
      {
        id: 'me',
        handle: 'lince.rosso',
        initial: 'L',
        tone: 'neutral',
        mine: true,
        photo: { uri: 'https://signed.test/a/me', cacheKey: 'me' },
      },
      { id: 's1', handle: 'volpe.viola', initial: 'V', tone: 'going' },
    ];
    await render(<TopBar {...baseProps} stories={stories} />);
    expect(screen.getAllByTestId('avatar-image', { includeHiddenElements: true })).toHaveLength(1);
    expect(screen.getByText('V', { includeHiddenElements: true })).toBeOnTheScreen();
  });
});

describe('TopBar: la mia foto accanto al mio @handle', () => {
  it('mostra la mia foto quando c’è', async () => {
    const myPhoto = { uri: 'https://signed.test/a/me', cacheKey: 'me' };
    await render(<TopBar {...baseProps} myPhoto={myPhoto} stories={[]} />);
    expect(screen.getAllByTestId('avatar-image', { includeHiddenElements: true })).toHaveLength(1);
    expect(screen.getByText('@lince.rosso')).toBeOnTheScreen();
  });

  it('senza foto resta l’iniziale del mio handle', async () => {
    await render(<TopBar {...baseProps} stories={[]} />);
    expect(screen.queryByTestId('avatar-image', { includeHiddenElements: true })).toBeNull();
    expect(screen.getByText('L', { includeHiddenElements: true })).toBeOnTheScreen();
  });
});

describe('TopBar', () => {
  it('mostra l’handle e apre il profilo', async () => {
    const onOpenProfile = jest.fn();
    await render(<TopBar {...baseProps} onOpenProfile={onOpenProfile} />);
    expect(screen.getByText('@lince.rosso')).toBeOnTheScreen();
    await fireEvent.press(screen.getByRole('button', { name: 'ui:topBar.profile' }));
    expect(onOpenProfile).toHaveBeenCalled();
  });

  it('mostra il pallino delle novità solo se ce ne sono', async () => {
    const { rerender } = await render(<TopBar {...baseProps} />);
    expect(screen.queryByTestId('news-dot', { includeHiddenElements: true })).not.toBeOnTheScreen();
    await rerender(<TopBar {...baseProps} hasNews />);
    expect(screen.getByTestId('news-dot', { includeHiddenElements: true })).toBeOnTheScreen();
  });

  it('mostra sempre l’icona del feedback, grande quanto il cuore, e la apre al tocco', async () => {
    const onOpenFeedback = jest.fn();
    await render(<TopBar {...baseProps} onOpenFeedback={onOpenFeedback} />);
    const feedback = screen.getByRole('button', { name: 'ui:topBar.feedback' });
    const news = screen.getByRole('button', { name: 'ui:topBar.news' });
    const hidden = { includeHiddenElements: true };
    expect(screen.getByTestId('icon-feedback', hidden).props.width).toBe(
      screen.getByTestId('icon-heart', hidden).props.width,
    );
    expect(StyleSheet.flatten(feedback.props.style).height).toBe(
      StyleSheet.flatten(news.props.style).height,
    );
    await fireEvent.press(feedback);
    expect(onOpenFeedback).toHaveBeenCalled();
  });

  it('senza storie passate dalla schermata non mostra la barra delle storie', async () => {
    await render(<TopBar {...baseProps} stories={undefined} />);
    expect(screen.queryByTestId('story-strip')).toBeNull();
  });

  it('con le storie (Feed) mostra la barra', async () => {
    await render(<TopBar {...baseProps} />);
    expect(screen.getByTestId('story-strip')).toBeOnTheScreen();
  });

  it('il cuore delle novità è grande (30)', async () => {
    await render(<TopBar {...baseProps} />);
    expect(screen.getByTestId('icon-heart', { includeHiddenElements: true }).props.width).toBe(30);
  });

  it('feedback a sinistra, chat e cuore a destra (Miro, dic 2026)', async () => {
    await render(<TopBar {...baseProps} />);
    const labels = screen.getAllByRole('button').map((node) => node.props.accessibilityLabel);
    expect(labels.indexOf('ui:topBar.feedback')).toBeLessThan(labels.indexOf('ui:topBar.profile'));
    expect(labels.indexOf('ui:topBar.chat') + 1).toBe(labels.indexOf('ui:topBar.news'));
    expect(labels.indexOf('ui:topBar.profile')).toBeLessThan(labels.indexOf('ui:topBar.chat'));
  });

  it('l’icona della chat apre le chat e mostra quante non sono lette', async () => {
    const onOpenChat = jest.fn();
    const { rerender } = await render(<TopBar {...baseProps} onOpenChat={onOpenChat} />);
    expect(screen.queryByTestId('chat-badge', { includeHiddenElements: true })).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'ui:topBar.chat' }));
    expect(onOpenChat).toHaveBeenCalled();
    await rerender(<TopBar {...baseProps} chatUnread={12} />);
    expect(screen.getByText('9+')).toBeOnTheScreen();
  });

  it('elenca le storie e apre quella toccata', async () => {
    const onOpenStory = jest.fn();
    await render(<TopBar {...baseProps} onOpenStory={onOpenStory} />);
    expect(screen.getByRole('button', { name: 'ui:topBar.myStoryA11y' })).toBeOnTheScreen();
    await fireEvent.press(
      screen.getByRole('button', { name: 'ui:topBar.storyA11y({"handle":"@volpe.viola"})' }),
    );
    expect(onOpenStory).toHaveBeenCalledWith('s1');
  });

  it('distingue le storie non viste (anello sfumato) da quelle viste (anello grigio)', async () => {
    await render(<TopBar {...baseProps} />);
    expect(screen.getAllByTestId('story-ring-new')).toHaveLength(1);
    expect(screen.getAllByTestId('story-ring-seen')).toHaveLength(2);
  });

  it('il nome sotto la storia ha spazio largo almeno quanto l’anello e va su una riga', async () => {
    const stories: Story[] = [
      { id: 's1', handle: 'demo.milano2', initial: 'D', tone: 'going', seen: false },
    ];
    await render(<TopBar {...baseProps} stories={stories} />);
    const name = screen.getByText('demo.milano2');
    expect(name.props.numberOfLines).toBe(1);
    expect(name.props.ellipsizeMode).toBe('tail');
    const label = StyleSheet.flatten(name.props.style);
    expect(label.width).toBeGreaterThanOrEqual(STORY_RING_SIZE + 8);
    expect(label.textAlign).toBe('center');
  });
});

describe('TopBar: telefoni Android stretti (Miro, dic 2026)', () => {
  it('un @tag lungo si accorcia con i puntini invece di spingere il cuore fuori dallo schermo', async () => {
    await render(<TopBar {...baseProps} handle="merlo.turchese.lungo" />);
    const handle = screen.getByText('@merlo.turchese.lungo');
    expect(handle.props.numberOfLines).toBe(1);
    expect(handle.props.ellipsizeMode).toBe('tail');
    expect(handle.props.maxFontSizeMultiplier).toBeLessThanOrEqual(1.2);
    const profile = screen.getByRole('button', { name: 'ui:topBar.profile' });
    expect(StyleSheet.flatten(profile.props.style)).toMatchObject({ flexShrink: 1, minWidth: 0 });
  });

  it('chat e cuore non si restringono mai', async () => {
    await render(<TopBar {...baseProps} />);
    const right = screen.getByTestId('topbar-right');
    expect(StyleSheet.flatten(right.props.style)).toMatchObject({ flexShrink: 0 });
  });
});
