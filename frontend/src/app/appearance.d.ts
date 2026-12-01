interface Window {
  mujicaTheme: {
    getSnapshot(): 'dark' | 'light';
    set(value: 'dark' | 'light'): void;
    subscribe(listener: () => void): () => void;
  };
}
