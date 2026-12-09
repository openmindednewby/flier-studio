export const enum EncoderPath {
  WebCodecs = 'webcodecs',
  Recorder = 'recorder',
}

/** Frame-exact WebCodecs encoding when the browser has the format's encoder; MediaRecorder otherwise. */
export const encoderPath = (webCodecs: boolean): EncoderPath => (webCodecs ? EncoderPath.WebCodecs : EncoderPath.Recorder);
