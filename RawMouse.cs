using System;
using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Windows.Forms;

// Dedicated message-only window. Never change Electron's own Raw Input registration.
sealed class RawMouse : NativeWindow {
    [StructLayout(LayoutKind.Sequential)]
    struct Device { public ushort page, usage; public uint flags; public IntPtr target; }
    [StructLayout(LayoutKind.Sequential)]
    struct Header { public uint type, size; public IntPtr device, param; }
    [StructLayout(LayoutKind.Explicit, Size=24)]
    struct Mouse {
        [FieldOffset(0)] public ushort flags;
        [FieldOffset(12)] public int x;
        [FieldOffset(16)] public int y;
    }
    [StructLayout(LayoutKind.Sequential)]
    struct Packet { public Header header; public Mouse mouse; }
    [DllImport("user32.dll", SetLastError=true)]
    static extern bool RegisterRawInputDevices(ref Device device, uint count, uint size);
    [DllImport("user32.dll", SetLastError=true)]
    static extern uint GetRawInputData(IntPtr handle, uint command, out Packet packet, ref uint size, uint headerSize);
    static readonly uint headerSize = (uint)Marshal.SizeOf(typeof(Header));
    static readonly uint packetSize = (uint)Marshal.SizeOf(typeof(Packet));
    long dx, dy;
    // Keep independent mouse streams apart during calibration.
    IntPtr source;
    bool test;

    void Accumulate(Packet p) {
        // RIM_TYPEMOUSE only. Absolute tablet coordinates are not relative motion.
        if (p.header.type != 0 || (p.mouse.flags & 1) != 0) return;
        if (source != p.header.device) Flush();
        source = p.header.device;
        dx += p.mouse.x;
        dy += p.mouse.y;
    }
    protected override void WndProc(ref Message m) {
        if (m.Msg == 0x00FF) { // WM_INPUT
            Packet p;
            uint size = packetSize;
            if (GetRawInputData(m.LParam, 0x10000003, out p, ref size, headerSize) == packetSize)
                Accumulate(p);
        }
        base.WndProc(ref m);
    }
    void Flush() {
        if (dx == 0 && dy == 0) return;
        Console.WriteLine(test ? "{0} {1}" : "{0} {1} {2}", dx, dy, source.ToInt64());
        dx = dy = 0;
    }
    static int Main(string[] args) {
        var window = new RawMouse();
        if (packetSize != (IntPtr.Size == 8 ? 48 : 40)) return 2;
        window.CreateHandle(new CreateParams { Parent = new IntPtr(-3) });
        var d = new Device { page=1, usage=2, flags=0x100, target=window.Handle }; // RIDEV_INPUTSINK
        if (!RegisterRawInputDevices(ref d, 1, (uint)Marshal.SizeOf(typeof(Device)))) {
            Console.Error.WriteLine(Marshal.GetLastWin32Error());
            return 3;
        }
        if (args.Length == 1 && args[0] == "--test") {
            window.test = true;
            window.Accumulate(new Packet { mouse = new Mouse { x=7, y=-2 } });
            window.Accumulate(new Packet { mouse = new Mouse { flags=1, x=960, y=540 } });
            window.Accumulate(new Packet { mouse = new Mouse { x=3, y=1 } });
            window.Flush();
            window.Flush();
            window.DestroyHandle();
            return 0;
        }
        if (args.Length != 1) return 4;
        using (var parent = Process.GetProcessById(int.Parse(args[0])))
        using (var timer = new Timer { Interval=8 }) {
            timer.Tick += delegate {
                if (parent.HasExited) { Application.ExitThread(); return; }
                window.Flush();
            };
            timer.Start();
            Application.Run();
        }
        window.DestroyHandle();
        return 0;
    }
}
