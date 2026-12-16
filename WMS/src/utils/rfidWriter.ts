import { NativeModules } from 'react-native';

export interface RfidWriteResult {
  success: boolean;
  epc: string;
  value?: string;
  verified: boolean;
  error?: string;
}

const { UHFModule } = NativeModules;

/**
 * Writes data into the RFID tag's EPC memory bank (Bank 1) with read-back verification.
 * Does NOT use or touch User Memory.
 *
 * @param targetEpc The current EPC of the tag to target.
 * @param text The new text value to encode and write.
 * @param accessPassword Optional 4-byte access password (empty or 8 hex characters).
 * @returns Structured result indicating write and verification status.
 */
export async function writeRFIDData(
  targetEpc: string,
  text: string,
  accessPassword?: string,
): Promise<RfidWriteResult> {
  if (!UHFModule || typeof UHFModule.writeRFIDData !== 'function') {
    return {
      success: false,
      epc: targetEpc,
      verified: false,
      error: 'UHFModule.writeRFIDData is not available on this device.',
    };
  }

  try {
    const result: RfidWriteResult = await UHFModule.writeRFIDData(
      targetEpc,
      text,
      accessPassword ?? '',
    );
    return result;
  } catch (error: any) {
    return {
      success: false,
      epc: targetEpc,
      verified: false,
      error: error?.message || 'Unexpected native error during RFID write.',
    };
  }
}
