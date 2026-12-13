import { useEffect, useState } from 'react';
import { signPhotoUrls } from './api';

// Satu permintaan untuk banyak foto; hasilnya peta { path: signedUrl }.
export function useSignedUrls(paths: string[]): Record<string, string> {
  const [urls, setUrls] = useState<Record<string, string>>({});
  const key = paths.join('|');

  useEffect(() => {
    let active = true;
    signPhotoUrls(key ? key.split('|') : [])
      .then((result) => {
        if (active) setUrls(result);
      })
      .catch(() => {
        if (active) setUrls({});
      });
    return () => {
      active = false;
    };
  }, [key]);

  return urls;
}
