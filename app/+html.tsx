import { ScrollViewStyleReset } from 'expo-router/html';
import type { PropsWithChildren } from 'react';
export default function Root({children}:PropsWithChildren) {return <html lang="pt-BR"><head><meta charSet="utf-8"/><meta name="viewport" content="width=device-width, initial-scale=1"/><meta name="theme-color" content="#101715"/><ScrollViewStyleReset/><link rel="stylesheet" href="/accessibility.css"/></head><body>{children}</body></html>;}
