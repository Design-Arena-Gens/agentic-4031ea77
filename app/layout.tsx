export const metadata = {
  title: 'Ferrari 2026 Shorts Generator',
  description: 'Create a 45s YouTube Shorts-style video with British male voiceover',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body style={{ margin: 0, background: '#0b0b0f', color: 'white', fontFamily: 'Inter, ui-sans-serif, system-ui, -apple-system' }}>
        {children}
      </body>
    </html>
  );
}
