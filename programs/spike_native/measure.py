"""Opens the spike's window, times it, types into it and prints numbers. python measure.py <spike.exe> <pictures> [input]
It only sends messages to the window it opened itself."""
import ctypes, ctypes.wintypes as w, psutil, shutil, subprocess, sys, time, threading, struct, zlib, os

exe, shots = (os.path.abspath(p) for p in sys.argv[1:3])
only_input = sys.argv[3:] == ['input']
u, g, k = ctypes.windll.user32, ctypes.windll.gdi32, ctypes.windll.kernel32
u.SetProcessDpiAwarenessContext(ctypes.c_void_p(-4))
u.PostMessageW.argtypes = u.SendMessageW.argtypes = [w.HWND, w.UINT, w.WPARAM, w.LPARAM]


class Run:
    def __init__(self, *args, program=exe):
        self.lines, self.start = [], time.time_ns()
        self.p = subprocess.Popen([program, 'window', *args], stderr=subprocess.PIPE,
                                  creationflags=subprocess.NORMAL_PRIORITY_CLASS)  # the runner's own is idle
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


def weigh(pid, seconds=20):
    return powershell(f"$p=Get-Process -Id {pid}; $a=$p.TotalProcessorTime.TotalMilliseconds; Start-Sleep {seconds}; $p.Refresh(); "
        f"'private {{0:n1}} MB, working set {{1:n1}} MB, processor {{2:n0}} ms in {seconds} idle seconds' -f ($p.PrivateMemorySize64/1MB),($p.WorkingSet64/1MB),($p.TotalProcessorTime.TotalMilliseconds-$a); "
        f"$c=(Get-Counter '\\GPU Process Memory(pid_{pid}_*)\\*' -ErrorAction SilentlyContinue).CounterSamples; foreach($s in $c){{ '  GPU {{0}} {{1:n1}} MB' -f $s.Path.Split('\\')[-1],($s.CookedValue/1MB) }}")


def wakeups(pid, seconds=20):
    """How often the program's threads ran while nothing happened."""
    p = psutil.Process(pid)
    count = lambda: sum(p.num_ctx_switches()[:2])
    before = count(); time.sleep(seconds)
    return f'{(count() - before) / seconds:.1f} context switches a second, {p.num_threads()} threads'


def from_screen(h):
    """The window as the screen shows it: only so does a stretched picture show. Gives where the side ends, in pixels."""
    r = w.RECT(); u.GetWindowRect(h, ctypes.byref(r))
    screen = u.GetDC(0)
    y = r.bottom - 60
    dc = g.CreateCompatibleDC(screen); bmp = g.CreateCompatibleBitmap(screen, 600, 1); g.SelectObject(dc, bmp)
    g.BitBlt(dc, 0, 0, 600, 1, screen, r.left, y, 0x00CC0020)
    head = struct.pack('<IiiHHIIiiII', 40, 600, -1, 1, 32, 0, 0, 0, 0, 0, 0)
    px = ctypes.create_string_buffer(2400)
    g.GetDIBits(dc, bmp, 0, 1, px, head, 0)
    g.DeleteObject(bmp); g.DeleteDC(dc); u.ReleaseDC(0, screen)
    side = px.raw[80:83]
    return next((x for x in range(20, 600) if px.raw[x * 4:x * 4 + 3] != side), -1)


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


def times(r): return '  '.join(f'{n} {r.at(n):.0f}' for n in ('main', 'opened', 'ready', 'first frame'))


def start_and_weight():
    print('== start, milliseconds after the program was started')
    for i in range(6):
        r = Run()
        print(times(r))
        time.sleep(1)
        if i == 5: print(weigh(r.p.pid)); print(wakeups(r.p.pid))
        r.close()
        if i == 5: print(r.lines[-1])
    print('== almost no note')
    r = Run('--small'); print(times(r)); time.sleep(1); print(weigh(r.p.pid, 5)); r.close()
    print('== the same with a note of 1 MB')
    for i in range(3):
        r = Run('--big')
        print(times(r))
        if i == 2: print(weigh(r.p.pid))
        r.close()
    print('== a program file Windows has never seen')
    for i in range(3):
        copy = os.path.join(shots, f'fresh-{time.time_ns()}.exe')
        shutil.copyfile(exe, copy)
        with open(copy, 'ab') as f: f.write(str(time.time_ns()).encode())
        r = Run(program=copy)
        print(times(r))
        r.close()
        os.remove(copy)
    print('== a window that stays hidden')
    r = Run('--hidden-for-long'); r.at('ready'); time.sleep(2)
    print(weigh(r.p.pid))
    r.p.kill()
    print('== hidden window, then shown')
    for i in range(4):
        r = Run('--hidden')
        shown, frame = r.at('show'), r.at('first frame')
        print(f'show to first frame {frame - shown:.1f}')
        r.close()
    r = Run('--glide'); time.sleep(6.5)
    print('==', [l for l in r.lines if l.startswith('glide')])
    r.close()


def inputs():
    print('== input')
    r = Run(); r.at('first frame'); time.sleep(.5)
    h = r.window()
    dpi = u.GetDpiForWindow(h); s = dpi / 96
    print('dpi', dpi)
    point = lambda x, y: (int(y * s) << 16) | int(x * s)
    def step(name, act):
        before = picture(h, 'before.png')
        act(); time.sleep(1)  # a picture taken sooner missed what was slow to come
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
    # A wheel message carries the place on the screen, not in the window
    corner = w.POINT(int(600 * s), int(400 * s)); u.ClientToScreen(h, ctypes.byref(corner))
    on_screen = (corner.y & 0xFFFF) << 16 | corner.x & 0xFFFF
    step('window wheel', lambda: [u.PostMessageW(h, 0x20A, (-120 & 0xFFFF) << 16, on_screen) for _ in range(5)])
    step('window right click', lambda: click(700, 300, 0x204, 0x205, 2))
    click(700, 300)  # closes the menu, so that what the middle button does shows by itself
    time.sleep(.4)
    step('window middle click', lambda: click(700, 300, 0x207, 0x208, 16))
    def resize():
        for i in range(40):
            u.SetWindowPos(h, 0, 0, 0, int((900 + i * 8) * s), int(700 * s), 0x16)
            time.sleep(.012)
    # A selection pulled below the window: the pointer's messages stop, the note must go on scrolling
    u.PostMessageW(h, 0x201, 1, point(600, 400)); u.PostMessageW(h, 0x200, 1, point(600, 900)); time.sleep(.3)
    step('window selection pulled on', lambda: time.sleep(.5))
    u.PostMessageW(h, 0x202, 0, point(600, 900)); time.sleep(.2)
    step('window after letting go', lambda: time.sleep(.4))
    u.SetForegroundWindow(h); u.SetWindowPos(h, -1, 0, 0, 0, 0, 0x13); time.sleep(.3)
    edges = []
    print('the side ends at', from_screen(h), 'on the screen; about', int(220 * s) + 8, 'if the window can be seen at all')
    for i in range(120):
        u.SetWindowPos(h, 0, 0, 0, int((900 + (i * 37) % 700) * s), int(700 * s), 0x16)
        edges.append(from_screen(h))
    u.SetWindowPos(h, -2, 0, 0, 0, 0, 0x13)
    print('where the side ends on the screen in a fast resize:', {x: edges.count(x) for x in sorted(set(edges))})
    # Another screen's scale, told as Windows tells it
    r2 = w.RECT(); u.GetWindowRect(h, ctypes.byref(r2))
    r2.right, r2.bottom = r2.left + 1500, r2.top + 1050
    u.SendMessageW(h, 0x2E0, 144 << 16 | 144, ctypes.addressof(r2)); time.sleep(.5)
    picture(h, 'scale-150.png')
    u.SetWindowPos(h, 0, 0, 0, 1100, 1050, 0x16); time.sleep(1); picture(h, 'scale-150-narrow.png')
    u.SendMessageW(h, 0x2E0, dpi << 16 | dpi, ctypes.addressof(r2)); time.sleep(.3)
    print(wakeups(r.p.pid))
    at = time.time(); step('window resized 40 times', resize); print(f'  {time.time() - at:.2f} s')
    print(weigh(r.p.pid))
    print('closed with', r.close(), r.lines[-1])
    os.remove(os.path.join(shots, 'before.png'))


if not only_input: start_and_weight()
inputs()
