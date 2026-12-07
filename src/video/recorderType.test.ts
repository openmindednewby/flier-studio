import { describe, expect, it } from 'vitest';
import { recorderType } from './recorderType';

describe('recorderType', () => {
  it('with Chrome supporting both MP4 and WebM, picks WebM VP9 because Chrome MP4 recording froze the page', () => {
    const supported = (): boolean => true;

    const type = recorderType(supported);

    expect(type).toEqual({ mimeType: 'video/webm;codecs=vp9', ext: 'webm' });
  });

  it('with Safari supporting only MP4, picks MP4', () => {
    const supported = (type: string): boolean => type.startsWith('video/mp4');

    const type = recorderType(supported);

    expect(type).toEqual({ mimeType: 'video/mp4;codecs=avc1.640028', ext: 'mp4' });
  });
});
