import { ImageResponse } from 'next/og';

export const alt = 'Folio, a quieter way to read the web';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default function OpenGraphImage() {
  return new ImageResponse(
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        padding: '74px 78px',
        background: '#f5f2ec',
        color: '#272b3e',
        fontFamily: 'sans-serif',
      }}
    >
      <div style={{ width: 610, display: 'flex', flexDirection: 'column' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 58 }}>
          <div
            style={{
              width: 50,
              height: 50,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              borderRadius: 14,
              background: '#414d80',
              color: 'white',
              fontSize: 28,
              fontWeight: 700,
            }}
          >
            f.
          </div>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              fontSize: 34,
              fontWeight: 700,
              letterSpacing: -1.5,
            }}
          >
            folio<span style={{ color: '#a64f3d' }}>.</span>
          </div>
        </div>
        <div
          style={{
            color: '#98523f',
            fontSize: 15,
            fontWeight: 700,
            letterSpacing: 2.5,
            marginBottom: 21,
          }}
        >
          YOUR READING, YOUR RHYTHM
        </div>
        <div
          style={{
            fontFamily: 'Georgia, serif',
            fontSize: 66,
            lineHeight: 1.07,
            letterSpacing: -2.5,
            fontWeight: 700,
            maxWidth: 590,
          }}
        >
          A quieter way to read the web.
        </div>
        <div style={{ fontSize: 20, lineHeight: 1.5, color: '#606477', marginTop: 24 }}>
          A personal reader for RSS, Atom, and JSON Feed.
        </div>
        <div style={{ fontSize: 16, color: '#73778a', marginTop: 43 }}>folio.theroks.com</div>
      </div>
      <div
        style={{
          width: 350,
          height: 370,
          display: 'flex',
          flexDirection: 'column',
          padding: '30px 28px',
          borderRadius: 18,
          background: '#fffefa',
          border: '1px solid #dedbd4',
          boxShadow: '0 18px 50px rgba(47, 48, 67, 0.12)',
          transform: 'rotate(2deg)',
        }}
      >
        <div style={{ fontSize: 12, color: '#838696', letterSpacing: 1.6, fontWeight: 700 }}>
          MONDAY · READING LIST
        </div>
        <div
          style={{
            fontFamily: 'Georgia, serif',
            fontSize: 29,
            fontWeight: 700,
            marginTop: 13,
            marginBottom: 18,
          }}
        >
          Today, at your pace
        </div>
        <div style={{ height: 1, width: '100%', background: '#e6e2dc', marginBottom: 18 }} />
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 13, marginBottom: 24 }}>
          <div
            style={{
              width: 34,
              height: 34,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              borderRadius: 10,
              background: '#f3e4dc',
              color: '#9a4e3b',
              fontSize: 15,
              fontWeight: 700,
            }}
          >
            N
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, flex: 1 }}>
            <div style={{ color: '#9a4e3b', fontSize: 11, fontWeight: 700, letterSpacing: 1 }}>
              THE DAILY EDIT · 8 MIN
            </div>
            <div style={{ fontFamily: 'Georgia, serif', fontSize: 19, lineHeight: 1.25 }}>
              Small ideas for a more curious day
            </div>
          </div>
        </div>
        <div style={{ height: 1, width: '100%', background: '#e6e2dc', marginBottom: 18 }} />
        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 13 }}>
          <div
            style={{
              width: 34,
              height: 34,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              borderRadius: 10,
              background: '#e8e9f3',
              color: '#414d80',
              fontSize: 15,
              fontWeight: 700,
            }}
          >
            A
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, flex: 1 }}>
            <div style={{ color: '#414d80', fontSize: 11, fontWeight: 700, letterSpacing: 1 }}>
              STUDIO NOTES · 5 MIN
            </div>
            <div style={{ fontFamily: 'Georgia, serif', fontSize: 19, lineHeight: 1.25 }}>
              Notes on making room to think
            </div>
          </div>
        </div>
        <div style={{ marginTop: 'auto', color: '#777b8c', fontSize: 12, letterSpacing: 1 }}>
          BUILT FROM YOUR SUBSCRIPTIONS
        </div>
      </div>
    </div>,
    size,
  );
}
