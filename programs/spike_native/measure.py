"""Opens the spike's window, times it, types into it and prints numbers. python measure.py <spike.exe> <pictures>
It only sends messages to the window it opened itself."""
import ctypes, ctypes.wintypes as w, subprocess, sys, time, threading, struct, zlib, os

exe, shots = sys.argv[1:3]
u, g, k = ctypes.windll.user32, ctypes.windll.gdi32, ctypes.windll.kernel32
u.SetProcessDpiAwarenessContext(ctypes.c_void_p(-4))
u.PostMessageW.argtypes = u.SendMessageW.argtypes = [w.HWND, w.UINT, w.WPARAM, w.LPARAM]


class Run:
    def __init__(self, *args):
        self.lines, self.start = [], time.time_ns()
        self.p = subprocess.Popen([exe, 'window', *args], stderr=subprocess.PIPE)
        threading.Thread(target=self.read, daemon=True).start()

    def read(self):
        for line in self.p.stderr: self.lines.append(line.decode('utf8', 'replace').strip())

    def at(self, name, wait=10):
        end = time.time() + wait
        while time.time() < end:
            for line in self.lines:
                if line.startswith(name + ' '): return (int(line.split()[-1]) - self.start) / 1e6
            time.sleep(.01)
        return float('nan')

    def window(self):
        found = []
        def each(h, _):
            pid = w.DWORD()
            u.GetWindowThreadProcessId(h, ctypes.byref(pid))
            if pid.value == self.p.pid and u.IsWindowVisible(h): found.append(h)
            return True
        u.EnumWindows(ctypes.WINFUNCTYPE(ctypes.c_bool, w.HWND, w.LPARAM)(each), 0)
        return found[0] if found else None

    def close(self):
        h = self.window()
        if h: u.PostMessageW(h, 0x10, 0, 0)
        try: return self.p.wait(5)
        except subprocess.TimeoutExpired:
            self.p.kill()
            return 'killed'


def powershell(code): return subprocess.run(['powershell', '-NoProfile', '-Command', code], capture_output=True, text=True).stdout.strip()


def weigh(pid):
    return powershell(f"$p=Get-Process -Id {pid}; $a=$p.TotalProcessorTime.TotalMilliseconds; Start-Sleep 5; $p.Refresh(); "
        f"'private {{0:n1}} MB, working set {{1:n1}} MB, processor {{2:n0}} ms in 5 idle seconds' -f ($p.PrivateMemorySize64/1MB),($p.WorkingSet64/1MB),($p.TotalProcessorTime.TotalMilliseconds-$a); "
        f"$c=(Get-Counter '\\GPU Process Memory(pid_{pid}_*)\\*' -ErrorAction SilentlyContinue).CounterSamples; foreach($s in $c){{ '  GPU {{0}} {{1:n1}} MB' -f $s.Path.Split('\\')[-1],($s.CookedValue/1MB) }}")


def picture(h, name):
    r = w.RECT(); u.GetWindowRect(h, ctypes.byref(r))
    W, H = r.right - r.left, r.bottom - r.top
    screen = u.GetDC(0); dc = g.CreateCompatibleDC(screen); bmp = g.CreateCompatibleBitmap(screen, W, H); g.SelectObject(dc, bmp)
    u.PrintWindow(h, dc, 2)
    head = struct.pack('<IiiHHIIiiII', 40, W, -H, 1, 32, 0, 0, 0, 0, 0, 0)
    px = ctypes.create_string_buffer(W * H * 4)
    g.GetDIBits(dc, bmp, 0, H, px, head, 0)
    g.DeleteObject(bmp); g.DeleteDC(dc); u.ReleaseDC(0, screen)
    raw = bytearray()
    for y in range(H):
        row = px.raw[y * W * 4:(y + 1) * W * 4]
        line = bytearray(W * 3); line[0::3], line[1::3], line[2::3] = row[2::4], row[1::4], row[0::4]
        raw += b'\0' + line
    part = lambda t, d: struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d))
    open(os.path.join(shots, name), 'wb').write(b'\x89PNG\r\n\x1a\n' + part(b'IHDR', struct.pack('>IIBBBBB', W, H, 8, 2, 0, 0, 0)) + part(b'IDAT', zlib.compress(bytes(raw), 6)) + part(b'IEND', b''))
    return zlib.crc32(bytes(raw))


def main():
    print('== start, milliseconds after the program was started')
    for i in range(6):
        r = Run()
        print('  '.join(f'{n} {r.at(n):.0f}' for n in ('main', 'opened', 'ready', 'first frame')))
        time.sleep(1)
        if i == 5: print(weigh(r.p.pid))
        r.close()
    print('== hidden window, then shown')
    for i in range(4):
        r = Run('--hidden')
        shown, frame = r.at('show'), r.at('first frame')
        print(f'show to first frame {frame - shown:.1f}')
        r.close()
    r = Run('--glide'); time.sleep(6.5)
    print('==', [l for l in r.lines if l.startswith('glide')])
    r.close()

    print('== input')
    r = Run(); r.at('first frame'); time.sleep(.5)
    h = r.window()
    dpi = u.GetDpiForWindow(h); s = dpi / 96
    print('dpi', dpi)
    point = lambda x, y: (int(y * s) << 16) | int(x * s)
    def step(name, act):
        before = picture(h, 'before.png')
        act(); time.sleep(.4)
        print(f'{name}: {"drawn" if picture(h, name.replace(" ", "-") + ".png") != before else "NOTHING CHANGED"}')
    def click(x, y, down=0x201, up=0x202, flag=1):
        u.PostMessageW(h, down, flag, point(x, y)); u.PostMessageW(h, up, 0, point(x, y))
    step('window left click', lambda: click(600, 190))
    step('window letters', lambda: [u.PostMessageW(h, 0x102, ord(c), 1) for c in 'tiếng Việt '])
    # A Vietnamese keyboard program deletes the letter and sends the accented one as a packet
    def keyboard_program():
        u.PostMessageW(h, 0x100, 8, 1); u.PostMessageW(h, 0x101, 8, 1)
        u.PostMessageW(h, 0x100, 0xE7, 1); u.PostMessageW(h, 0x102, ord('ệ'), 1); u.PostMessageW(h, 0x101, 0xE7, 1)
    step('window backspace and packet', keyboard_program)
    step('window wheel', lambda: [u.PostMessageW(h, 0x20A, (-120 & 0xFFFF) << 16, 0) for _ in range(5)])
    step('window right click', lambda: click(700, 300, 0x204, 0x205, 2))
    step('window middle click', lambda: click(700, 300, 0x207, 0x208, 16))
    def resize():
        for i in range(40):
            u.SetWindowPos(h, 0, 0, 0, int((900 + i * 8) * s), int(700 * s), 0x16)
            time.sleep(.012)
    at = time.time(); step('window resized 40 times', resize); print(f'  {time.time() - at:.2f} s')
    print(weigh(r.p.pid))
    print('closed with', r.close())
    os.remove(os.path.join(shots, 'before.png'))


main()
