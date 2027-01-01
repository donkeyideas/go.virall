/** App Store and Google Play download buttons. */
export function StoreBadges({ center = false }: { center?: boolean }) {
  return (
    <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', justifyContent: center ? 'center' : 'flex-start' }}>
      <a href="https://apps.apple.com/us/app/go-virall-social-intelligence/id6761445990" target="_blank" rel="noopener noreferrer" style={{ display: 'inline-flex', alignItems: 'center', gap: 10, padding: '10px 20px', background: '#000', borderRadius: 12, textDecoration: 'none', color: '#fff', lineHeight: 1.2, border: '1px solid #333' }}>
                <svg width="20" height="24" viewBox="0 0 384 512" fill="#fff"><path d="M318.7 268.7c-.2-36.7 16.4-64.4 50-84.8-18.8-26.9-47.2-41.7-84.7-44.6-35.5-2.8-74.3 20.7-88.5 20.7-15 0-49.4-19.7-76.4-19.7C63.3 141.2 4 184.8 4 273.5c0 26.2 4.8 53.3 14.4 81.2 12.8 36.7 59 126.7 107.2 125.2 25.2-.6 43-17.9 75.8-17.9 31.8 0 48.3 17.9 76.4 17.9 48.6-.7 90.4-82.5 102.6-119.3-65.2-30.7-61.7-90-61.7-91.9zm-56.6-164.2c27.3-32.4 24.8-62.1 24-72.5-24 1.3-52 16.4-67.9 34.9-17.5 19.8-27.8 44.3-25.6 71.9 26.1 2 49.9-11.4 69.5-34.3z"/></svg>
                <span><span style={{ fontSize: 9, opacity: 0.8, display: 'block', fontFamily: 'system-ui, sans-serif' }}>Download on the</span><span style={{ fontSize: 16, fontWeight: 600, fontFamily: 'system-ui, sans-serif' }}>App Store</span></span>
              </a>
              <a href="https://play.google.com/store/apps/details?id=com.govirall.app" target="_blank" rel="noopener noreferrer" style={{ display: 'inline-flex', alignItems: 'center', gap: 10, padding: '10px 20px', background: '#000', borderRadius: 12, textDecoration: 'none', color: '#fff', lineHeight: 1.2, border: '1px solid #333' }}>
                <svg width="20" height="22" viewBox="0 0 24 24" fill="none"><path d="M3.609 1.814L13.792 12 3.61 22.186a.996.996 0 0 1-.61-.92V2.734a1 1 0 0 1 .609-.92z" fill="#4285F4"/><path d="M17.545 8.297L14.58 10.01l-.788.788L3.61 1.814l.107-.052 13.828 7.535z" fill="#EA4335"/><path d="m20.061 10.658-2.516-1.361-3.753 3.753 2.516 2.252 3.753-2.044c.583-.319.583-1.6 0-2.6z" fill="#FBBC04"/><path d="M3.717 22.238l10.076-10.032 3.752 2.044-13.72 7.936-.108.052z" fill="#34A853"/></svg>
                <span><span style={{ fontSize: 9, opacity: 0.8, display: 'block', fontFamily: 'system-ui, sans-serif' }}>GET IT ON</span><span style={{ fontSize: 16, fontWeight: 600, fontFamily: 'system-ui, sans-serif' }}>Google Play</span></span>
              </a>
    </div>
  );
}
