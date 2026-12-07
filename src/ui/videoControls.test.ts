import { describe, expect, it, vi } from 'vitest';
import { videoFlier } from '../templates/builtInTemplates';
import { withDocs } from '../form/themeScope';
import { toDoc } from '../theme/flierTheme';
import { DEFAULT_LOOK, TINT_SWATCHES, videoSourceOf } from '../video/videoLook';
import { VideoFormat } from '../video/VideoFormat';
import { appendVideoGroup } from './videoControls';

function form(): HTMLElement {
  const box = document.createElement('section');
  box.innerHTML = '<div class="fold-body"><div class="row actions"></div></div>';
  return box;
}

describe('videoSourceOf', () => {
  it('with a flier with a video and no look saved, returns its url and the default look', () => {
    const { videoLook: _look, ...bare } = videoFlier();

    const source = videoSourceOf(bare);

    expect(source).toEqual({ url: bare.video, look: DEFAULT_LOOK });
  });

  it('with a flier without video, returns undefined', () => {
    const { video: _none, ...plain } = videoFlier();

    expect(videoSourceOf(plain)).toBeUndefined();
  });
});

describe('withDocs', () => {
  it('after a form edit, keeps the flier video and its look', () => {
    const flier = { ...videoFlier(), videoLook: { ...DEFAULT_LOOK, tint: TINT_SWATCHES.wine, fade: 0.6, mono: true } };

    const [next] = withDocs([flier], [toDoc(flier)]);

    expect([next.video, next.videoLook]).toEqual([flier.video, flier.videoLook]);
  });
});

describe('appendVideoGroup', () => {
  it('with a video flier, adds the Video group before the form actions; a swatch click sends that tint', () => {
    const box = form();
    const change = vi.fn();

    appendVideoGroup(box, videoFlier(), change);
    box.querySelector<HTMLButtonElement>('[data-testid=video-tint-wine]')?.click();

    expect([box.querySelector('[data-testid=form-group-video]')?.nextElementSibling?.className, change.mock.calls[0][0]]).toEqual(['row actions', { ...DEFAULT_LOOK, ...videoFlier().videoLook, tint: TINT_SWATCHES.wine }]);
  });

  it('with 15 seconds chosen in the length picker, sends a 15 s length', () => {
    const box = form();
    const change = vi.fn();
    appendVideoGroup(box, videoFlier(), change);
    const pick = box.querySelector<HTMLSelectElement>('[data-testid=video-length]');
    if (pick !== null) pick.value = '15';

    pick?.dispatchEvent(new Event('change'));

    expect(change.mock.calls[0][0]).toMatchObject({ seconds: 15 });
  });

  it('with WebM chosen in the format picker, sends the WebM format', () => {
    const box = form();
    const change = vi.fn();
    appendVideoGroup(box, videoFlier(), change);
    const pick = box.querySelector<HTMLSelectElement>('[data-testid=video-format]');
    if (pick !== null) pick.value = VideoFormat.Webm;

    pick?.dispatchEvent(new Event('change'));

    expect(change.mock.calls[0][0]).toMatchObject({ format: VideoFormat.Webm });
  });

  it('with a video flier and nothing chosen yet, shows 60 s and MP4', () => {
    const box = form();

    appendVideoGroup(box, videoFlier(), vi.fn());

    expect([box.querySelector<HTMLSelectElement>('[data-testid=video-length]')?.value, box.querySelector<HTMLSelectElement>('[data-testid=video-format]')?.value]).toEqual(['60', 'mp4']);
  });

  it('with a flier without video, adds nothing', () => {
    const box = form();

    appendVideoGroup(box, { ...videoFlier(), video: undefined }, vi.fn());

    expect(box.querySelector('[data-testid=form-group-video]')).toBeNull();
  });
});
