using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Threading;

// SDL's raw joystick interface also exposes non-standard arcade controllers.
class Controller {
    // XInput reports triggers separately from the two horizontal stick axes.
    [StructLayout(LayoutKind.Sequential)]
    struct State {
        public uint packet;
        public ushort buttons;
        public byte lt,rt;
        public short lx,ly,rx,ry;
    }
    [DllImport("xinput1_4.dll")]
    static extern uint XInputGetState(uint slot,out State state);
    static readonly int[] masks={0x1000,0x2000,0x4000,0x8000,0x100,0x200,
        0x20,0x10,0x40,0x80,1,2,4,8};
    static readonly State[] last=new State[4];
    static readonly bool[] online=new bool[4];
    static readonly bool[,] triggers=new bool[4,2];
    static void Xbox(int slot,State state){
        int id=-1-slot;
        if(!online[slot]){
            var name=System.Text.Encoding.UTF8.GetBytes("Xbox / XInput "+(slot+1));
            Console.WriteLine("+ {0} {1:x32} {2} 0,0,0,0 xbox",id,0x58420000+slot,Convert.ToBase64String(name));
            online[slot]=true;
        }
        State old=last[slot];
        for(int i=0;i<masks.Length;i++){
            if(((old.buttons^state.buttons)&masks[i])!=0)
                Console.WriteLine("b {0} {1} {2}",id,i,(state.buttons&masks[i])!=0?1:0);
        }
        for(int t=0;t<2;t++){
            int pressure=t==0?state.lt:state.rt;
            bool down=pressure>(triggers[slot,t]?20:30);
            if(down==triggers[slot,t])continue;
            triggers[slot,t]=down;
            Console.WriteLine("b {0} {1} {2}",id,14+t,down?1:0);
        }
        if(old.lx!=state.lx)Console.WriteLine("a {0} 0 {1}",id,state.lx);
        if(old.rx!=state.rx)Console.WriteLine("a {0} 2 {1}",id,state.rx);
        last[slot]=state;
    }
    static bool nativeAvailable=true;
    static long nextScan;
    static readonly Stopwatch watch=Stopwatch.StartNew();
    static void PollXbox(){
        if(!nativeAvailable)return;
        long now=watch.ElapsedMilliseconds;
        bool scan=now>=nextScan;
        if(scan)nextScan=now+800;
        for(int i=0;i<4;i++){
            if(!scan&&!online[i])continue;
            State state;
            uint result;
            try{result=XInputGetState((uint)i,out state);}
            catch(DllNotFoundException){nativeAvailable=false;return;}
            catch(EntryPointNotFoundException){nativeAvailable=false;return;}
            if(result==0){
                if(!online[i]||last[i].packet!=state.packet)Xbox(i,state);
            }else if(online[i]){
                Console.WriteLine("- {0}",-1-i);
                online[i]=false;
                last[i]=new State();
                triggers[i,0]=triggers[i,1]=false;
            }
        }
    }
    const string lib="SDL2.dll";
    [DllImport(lib)] static extern int SDL_SetHint(string key,string value);
    [DllImport(lib)] static extern int SDL_Init(uint flags);
    [DllImport(lib)] static extern void SDL_Quit();
    [DllImport(lib)] static extern int SDL_NumJoysticks();
    [DllImport(lib)] static extern IntPtr SDL_JoystickOpen(int index);
    [DllImport(lib)] static extern void SDL_JoystickClose(IntPtr j);
    [DllImport(lib)] static extern int SDL_JoystickInstanceID(IntPtr j);
    [DllImport(lib)] static extern Guid SDL_JoystickGetGUID(IntPtr j);
    [DllImport(lib)] static extern IntPtr SDL_JoystickName(IntPtr j);
    [DllImport(lib)] static extern int SDL_JoystickNumAxes(IntPtr j);
    [DllImport(lib)] static extern short SDL_JoystickGetAxis(IntPtr j,int index);
    [DllImport(lib)] static extern int SDL_JoystickAttachVirtual(int type,int axes,int buttons,int hats);
    [DllImport(lib)] static extern int SDL_JoystickSetVirtualAxis(IntPtr j,int axis,short value);
    [DllImport(lib)] static extern int SDL_JoystickSetVirtualButton(IntPtr j,int button,byte value);
    [StructLayout(LayoutKind.Explicit,Size=56)]
    struct Event {
        [FieldOffset(0)] public uint type;
        [FieldOffset(8)] public int id;
        [FieldOffset(12)] public byte index;
        [FieldOffset(13)] public byte state;
        [FieldOffset(16)] public short value;
    }
    [DllImport(lib)] static extern int SDL_PollEvent(out Event e);
    [DllImport(lib)] static extern int SDL_GameControllerTypeForIndex(int index);
    [DllImport(lib)] static extern IntPtr SDL_GameControllerOpen(int index);
    [DllImport(lib)] static extern void SDL_GameControllerClose(IntPtr controller);
    [DllImport(lib)] static extern short SDL_GameControllerGetAxis(IntPtr controller,int axis);
    // SDL GameController ordering -> common button slots shared with XInput.
    static readonly int[] psButtons={0,1,2,3,6,16,7,8,9,4,5,10,11,12,13,17,19,20,21,22,18};
    class DualSense {
        public IntPtr handle;
        public bool[] trigger=new bool[2];
        public void Input(Event e){
            if(e.type==0x650){
                if(e.index==0||e.index==2)
                    Console.WriteLine("a {0} {1} {2}",e.id,e.index,e.value);
                if(e.index==4||e.index==5){
                    int t=e.index-4;
                    bool on=e.value>(trigger[t]?2570:3855);
                    if(on==trigger[t])return;
                    trigger[t]=on;
                    Console.WriteLine("b {0} {1} {2}",e.id,14+t,on?1:0);
                }
            }else if((e.type==0x651||e.type==0x652)&&e.index<psButtons.Length){
                Console.WriteLine("b {0} {1} {2}",e.id,psButtons[e.index],e.type==0x651?1:0);
            }
        }
    }
    static int virtualPS=-1;
    static Dictionary<int,DualSense> sony=new Dictionary<int,DualSense>();
    static Dictionary<int,IntPtr> devices=new Dictionary<int,IntPtr>();
    static void Open(int index) {
        var j=SDL_JoystickOpen(index);
        if(j==IntPtr.Zero) return;
        int id=SDL_JoystickInstanceID(j);
        if(devices.ContainsKey(id)){SDL_JoystickClose(j);return;}
        devices[id]=j;
        if(SDL_GameControllerTypeForIndex(index)==7||index==virtualPS){
            var handle=SDL_GameControllerOpen(index);
            if(handle!=IntPtr.Zero){
                sony[id]=new DualSense{handle=handle};
                string title="DualSense / PS5";
                Console.WriteLine("+ {0} {1:N} {2} {3},0,{4},0 ps5",id,SDL_JoystickGetGUID(j),
                    Convert.ToBase64String(System.Text.Encoding.UTF8.GetBytes(title)),
                    SDL_GameControllerGetAxis(handle,0),SDL_GameControllerGetAxis(handle,2));
                return;
            }
        }
        var name=SDL_JoystickName(j);
        int n=0;
        if(name!=IntPtr.Zero) while(n<160 && Marshal.ReadByte(name,n)!=0)n++;
        var bytes=new byte[n];
        if(n>0)Marshal.Copy(name,bytes,0,n);
        var axes=new short[Math.Min(64,Math.Max(0,SDL_JoystickNumAxes(j)))];
        for(int a=0;a<axes.Length;a++)axes[a]=SDL_JoystickGetAxis(j,a);
        Console.WriteLine("+ {0} {1:N} {2} {3}",id,SDL_JoystickGetGUID(j),Convert.ToBase64String(bytes),string.Join(",",axes));
    }
    static void Pump(){
        Event e;
        while(SDL_PollEvent(out e)!=0){
            if(e.type==0x605){Open(e.id);continue;}
            if(!devices.ContainsKey(e.id))continue;
            DualSense ps;
            if(sony.TryGetValue(e.id,out ps)){
                if(e.type!=0x606){ps.Input(e);continue;}
                SDL_GameControllerClose(ps.handle);
                sony.Remove(e.id);
            }
            switch(e.type){
                case 0x600:Console.WriteLine("a {0} {1} {2}",e.id,e.index,e.value);break;
                case 0x602:Console.WriteLine("h {0} {1} {2}",e.id,e.index,e.state);break;
                case 0x603:case 0x604:Console.WriteLine("b {0} {1} {2}",e.id,e.index,e.state);break;
                case 0x606:
                    SDL_JoystickClose(devices[e.id]);devices.Remove(e.id);
                    Console.WriteLine("- {0}",e.id);break;
            }
        }
    }
    static int Main(string[] args){
        if(args.Length!=1)return 1;
        if(args[0]=="--test-xbox"){
            Xbox(0,new State());
            foreach(int mask in masks){
                Xbox(0,new State{buttons=(ushort)mask});
                Xbox(0,new State());
            }
            Xbox(0,new State{lt=31,rt=255,ly=30000,ry=-32000});
            Xbox(0,new State{lt=25,rt=25});
            Xbox(0,new State());
            Xbox(0,new State{lx=-30000,rx=30000});
            Xbox(0,new State{lx=30000,rx=-30000});
            Xbox(0,new State());
            return 0;
        }
        if(args[0]=="--check-xbox"){PollXbox();return 0;}
        SDL_SetHint("SDL_JOYSTICK_ALLOW_BACKGROUND_EVENTS","1");
        SDL_SetHint("SDL_JOYSTICK_HIDAPI_PS5","1");
        if(SDL_Init(0x2000)!=0)return 2;
        try{
            if(args[0]=="--test-ps5"){
                virtualPS=SDL_JoystickAttachVirtual(1,6,21,0);
                if(virtualPS<0)return 3;
                Pump();
                var j=SDL_JoystickOpen(virtualPS);
                if(j==IntPtr.Zero)return 4;
                for(int b=0;b<21;b++){
                    SDL_JoystickSetVirtualButton(j,b,1);Pump();
                    SDL_JoystickSetVirtualButton(j,b,0);Pump();
                }
                for(int a=0;a<6;a++){
                    SDL_JoystickSetVirtualAxis(j,a,30000);Pump();
                    SDL_JoystickSetVirtualAxis(j,a,-32768);Pump();
                    if(a<4){SDL_JoystickSetVirtualAxis(j,a,0);Pump();}
                }
                Thread.Sleep(300);Pump();
                SDL_JoystickClose(j);
                return 0;
            }
            if(args[0]=="--test"){
                int index=SDL_JoystickAttachVirtual(1,4,10,1);
                if(index<0)return 3;
                Pump();
                var j=SDL_JoystickOpen(index);
                if(j==IntPtr.Zero)return 4;
                SDL_JoystickSetVirtualAxis(j,0,12000);
                SDL_JoystickSetVirtualButton(j,2,1);Pump();
                SDL_JoystickSetVirtualButton(j,2,0);Pump();
                SDL_JoystickClose(j);
                return 0;
            }
            using(var parent=Process.GetProcessById(int.Parse(args[0]))){
                PollXbox();
                for(int i=0;i<SDL_NumJoysticks();i++)Open(i);
                Console.WriteLine("ready");
                while(!parent.HasExited){PollXbox();Pump();Thread.Sleep(2);}
            }
            return 0;
        }finally{foreach(var ps in sony.Values)SDL_GameControllerClose(ps.handle);foreach(var j in devices.Values)SDL_JoystickClose(j);SDL_Quit();}
    }
}
