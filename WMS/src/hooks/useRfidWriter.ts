import { useState, useCallback } from 'react';
import { writeRFIDData, type RfidWriteResult } from '../utils/rfidWriter';

export function useRfidWriter() {
  const [isWriting, setIsWriting] = useState(false);
  const [lastResult, setLastResult] = useState<RfidWriteResult | null>(null);

  const writeTag = useCallback(
    async (
      targetEpc: string,
      text: string,
      accessPassword?: string,
    ): Promise<RfidWriteResult> => {
      setIsWriting(true);
      try {
        const result = await writeRFIDData(targetEpc, text, accessPassword);
        setLastResult(result);
        return result;
      } finally {
        setIsWriting(false);
      }
    },
    [],
  );

  const resetResult = useCallback(() => {
    setLastResult(null);
  }, []);

  return {
    writeTag,
    isWriting,
    lastResult,
    resetResult,
  };
}
