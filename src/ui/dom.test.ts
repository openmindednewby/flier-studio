import { afterEach, describe, expect, it, vi } from 'vitest';
import { downloadBlob, submitOnEnter } from './dom';

function press(input: HTMLInputElement, init: KeyboardEventInit): KeyboardEvent {
  const event = new KeyboardEvent('keydown', { cancelable: true, ...init });
  input.dispatchEvent(event);
  return event;
}

describe('submitOnEnter', () => {
  it('with Enter, runs the action once and keeps the key from doing anything else', () => {
    const input = document.createElement('input');
    const action = vi.fn();
    submitOnEnter(input, action);

    const event = press(input, { key: 'Enter' });

    expect(action).toHaveBeenCalledTimes(1);
    expect(event.defaultPrevented).toBe(true);
  });

  it('with Shift+Enter, does not run the action', () => {
    const input = document.createElement('input');
    const action = vi.fn();
    submitOnEnter(input, action);

    press(input, { key: 'Enter', shiftKey: true });

    expect(action).not.toHaveBeenCalled();
  });

  it('with Enter while an IME is composing, does not run the action', () => {
    const input = document.createElement('input');
    const action = vi.fn();
    submitOnEnter(input, action);

    press(input, { key: 'Enter', isComposing: true });

    expect(action).not.toHaveBeenCalled();
  });

  it('with another key, does not run the action', () => {
    const input = document.createElement('input');
    const action = vi.fn();
    submitOnEnter(input, action);

    press(input, { key: 'a' });

    expect(action).not.toHaveBeenCalled();
  });
});

interface ClickSeen {
  attached: boolean;
  name: string;
}

function watchDownload(): { seen: ClickSeen; revoke: ReturnType<typeof vi.fn> } {
  vi.useFakeTimers();
  const revoke = vi.fn();
  Object.assign(URL, { createObjectURL: vi.fn(() => 'blob:flier'), revokeObjectURL: revoke });
  const seen: ClickSeen = { attached: false, name: '' };
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function record(this: HTMLAnchorElement) {
    seen.attached = this.isConnected;
    seen.name = this.download;
  });
  return { seen, revoke };
}

describe('downloadBlob', () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('with a video blob, clicks a link that is in the page and named, then removes it and keeps the URL alive past the first second', () => {
    const { seen, revoke } = watchDownload();

    downloadBlob(new Blob(['frames']), 'flier-1-video.mp4');

    vi.advanceTimersByTime(1000);
    expect({ ...seen, revoked: revoke.mock.calls.length, left: document.querySelectorAll('a[download]').length }).toEqual({ attached: true, name: 'flier-1-video.mp4', revoked: 0, left: 0 });
  });

  it('with a minute gone after the click, revokes the blob URL once', () => {
    const { revoke } = watchDownload();

    downloadBlob(new Blob(['png']), 'flier-1-story.png');

    vi.advanceTimersByTime(60_000);
    expect(revoke).toHaveBeenCalledWith('blob:flier');
  });
});
