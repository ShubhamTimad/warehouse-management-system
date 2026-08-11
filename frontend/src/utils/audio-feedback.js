/**
 * Barcode scanner feedback utility (Audio disabled per user configuration).
 */
class ScannerAudioFeedback {
  init() {}
  playSuccess() {}
  playError() {}
}

export const scannerAudio = new ScannerAudioFeedback();
