import {Skeleton} from './components/common/Skeleton'
import { useState } from 'react';
import { ArrowRight, Check, X } from 'lucide-react';
import { Button, IconButton } from './components/common/Button';
import { Dialog } from './components/common/Dialog';
import { Input } from './components/common/Input';
import { CustomDropdown } from './components/common/CustomDropdown';
import { AuthModal } from './components/common/AuthModal';

const colors = [
  'dracula-bg',
  'deep',
  'surface',
  'foreground',
  'purple',
  'pink',
  'cyan',
  'green',
  'yellow',
  'orange',
  'red',
  'comment',
];
const card =
  'bg-theme-card p-6 rounded-panel space-y-5 border border-theme-primary';
export default function Showcase() {
  const [side, setSide] = useState<'left' | 'center' | null>(null);
  const [auth, setAuth] = useState(false);
  const [size, setSize] = useState('md');
  return (
    <div className="frame py-12 space-y-8">
      <div className="space-y-4">
        <p className="text-accent text-xs font-pixel">UI KIT / 01</p>
        <h1 className="text-display">Dracula studio</h1>
        <p className="text-theme-secondary">
          Synthetic examples · Use Tab to inspect focus and the header to change
          theme.
        </p>
      </div>
      <div className="grid grid-cols-3 sm:grid-cols-6 xl:grid-cols-12 gap-3">
        {colors.map((color) => (
          <div key={color} className="text-xs text-theme-secondary">
            <div
              className="rounded-control h-16 mb-2 border border-theme-primary"
              style={{ backgroundColor: 'var(--' + color + ')' }}
            />
            {color}
          </div>
        ))}
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <section className={card}>
          <h2>Type & spacing</h2>
          <p className="text-title font-bold leading-tight">Bầu trời đêm</p>
          <h3>星空 · Đường chân trời</h3>
          <p>Inter / 16 · 0123456789</p>
          {[4, 8, 12, 16, 24, 32].map((n) => (
            <div key={n} className="flex gap-4 items-center text-xs">
              <span className="w-8">{n}px</span>
              <span
                className="bg-accent rounded-sm w-1/2"
                style={{ height: n }}
              />
            </div>
          ))}
        </section>
        <section className={card}>
          <h2>Controls</h2>
          <div className="flex flex-wrap gap-3">
            {(
              ['primary', 'secondary', 'outline', 'ghost', 'danger'] as const
            ).map((variant) => (
              <Button key={variant} variant={variant} className="capitalize">
                {variant}
              </Button>
            ))}
            <Button loading>Loading</Button>
            <Button disabled>Disabled</Button>
          </div>
          <Input label="Display name" placeholder="Nhập tên" />
          <Input label="Required field" error="Enter a value to continue." />
          <CustomDropdown
            label="Control size"
            options={['sm', 'md', 'lg'].map((value) => ({
              value,
              label: 'Size · ' + value,
            }))}
            value={size}
            onChange={setSize}
          />
        </section>
        <section className={card}>
          <h2>Feedback</h2>
          <div className="flex gap-3 flex-wrap">
            {['success', 'info', 'warning', 'danger'].map((name) => (
              <span
                key={name}
                className="border rounded-full text-xs px-3 py-1"
                style={{ color: 'var(--' + name + ')' }}
              >
                {name}
              </span>
            ))}
          </div>
          <Skeleton label="Loading preview…"/>
          <p>No examples selected.</p>
          <p role="alert" className="text-gamehub-danger">
            Error · Preview unavailable.
          </p>
        </section>
        <section className={card}>
          <h2>Overlays</h2>
          <div className="flex flex-wrap gap-3">
            <Button
              leading={<Check size={16} />}
              onClick={() => setSide('center')}
            >
              Dialog
            </Button>
            <Button
              variant="outline"
              trailing={<ArrowRight size={16} />}
              onClick={() => setSide('left')}
            >
              Drawer
            </Button>
          </div>
        </section>
      </div>
      {side && (
        <Dialog side={side} title="Example" onClose={() => setSide(null)}>
          <div className="p-4 space-y-6">
            <IconButton
              aria-label="Close example"
              onClick={() => setSide(null)}
            >
              <X />
            </IconButton>
            <h2>Example panel</h2>
            <Button onClick={() => setAuth(true)}>Open login dialog</Button>
            <AuthModal
              isOpen={auth}
              onClose={() => setAuth(false)}
              onSuccess={() => setSide(null)}
            />
          </div>
        </Dialog>
      )}
    </div>
  );
}
