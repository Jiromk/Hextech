
using System;
using System.IO;
using System.Text;
using System.Threading;
using System.Diagnostics;
using System.Collections.Generic;
using System.Runtime.InteropServices;
using System.Web.Script.Serialization;
using System.Windows.Automation;

class Program {
    [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
    public struct CREDENTIAL {
        public uint Flags;
        public uint Type;
        public string TargetName;
        public string Comment;
        public System.Runtime.InteropServices.ComTypes.FILETIME LastWritten;
        public uint CredentialBlobSize;
        public IntPtr CredentialBlob;
        public uint Persist;
        public uint AttributeCount;
        public IntPtr Attributes;
        public string TargetAlias;
        public string UserName;
    }

    [DllImport("Advapi32.dll", EntryPoint = "CredReadW", CharSet = CharSet.Unicode, SetLastError = true)]
    static extern bool CredRead(string target, uint type, int reservedFlag, out IntPtr credentialPtr);

    [DllImport("Advapi32.dll", EntryPoint = "CredWriteW", CharSet = CharSet.Unicode, SetLastError = true)]
    static extern bool CredWrite([In] ref CREDENTIAL userCredential, [In] uint flags);

    [DllImport("Advapi32.dll", EntryPoint = "CredDeleteW", CharSet = CharSet.Unicode, SetLastError = true)]
    static extern bool CredDelete(string target, uint type, int flags);

    [DllImport("Advapi32.dll", EntryPoint = "CredFree", SetLastError = true)]
    static extern void CredFree(IntPtr cred);

    [DllImport("user32.dll")] static extern bool IsIconic(IntPtr hWnd);
    [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr hWnd, int nCmdShow);
    [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr hWnd, out RECT lpRect);
    [DllImport("user32.dll")] static extern bool SetWindowPos(IntPtr hWnd, IntPtr hWndInsertAfter, int X, int Y, int cx, int cy, uint uFlags);
    [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint lpdwProcessId);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetClassNameW(IntPtr hWnd, StringBuilder lpClassName, int nMaxCount);
    [DllImport("user32.dll")] static extern short GetAsyncKeyState(int vKey);
    [DllImport("user32.dll")] static extern bool GetCursorPos(out POINT lpPoint);
    [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr hWnd);
    [DllImport("user32.dll")] static extern bool IsWindow(IntPtr hWnd);
    [DllImport("user32.dll")] static extern bool AttachThreadInput(uint idAttach, uint idAttachTo, bool fAttach);
    [DllImport("kernel32.dll")] static extern uint GetCurrentThreadId();

    [DllImport("kernel32.dll", SetLastError = true)]
    static extern IntPtr OpenProcess(uint dwDesiredAccess, bool bInheritHandle, uint dwProcessId);
    [DllImport("kernel32.dll", SetLastError = true)]
    static extern bool CloseHandle(IntPtr hObject);
    [DllImport("kernel32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
    static extern bool QueryFullProcessImageNameW(IntPtr hProcess, uint dwFlags, StringBuilder lpExeName, ref uint lpdwSize);

    [DllImport("user32.dll")] static extern bool OpenClipboard(IntPtr hWndNewOwner);
    [DllImport("user32.dll")] static extern bool CloseClipboard();
    [DllImport("user32.dll")] static extern bool EmptyClipboard();
    [DllImport("user32.dll")] static extern IntPtr SetClipboardData(uint uFormat, IntPtr hMem);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern uint RegisterClipboardFormatW(string lpszFormat);
    [DllImport("kernel32.dll")] static extern IntPtr GlobalAlloc(uint uFlags, UIntPtr dwBytes);
    [DllImport("kernel32.dll")] static extern IntPtr GlobalLock(IntPtr hMem);
    [DllImport("kernel32.dll")] static extern bool GlobalUnlock(IntPtr hMem);

    [StructLayout(LayoutKind.Sequential)]
    public struct RECT { public int Left, Top, Right, Bottom; }
    [StructLayout(LayoutKind.Sequential)]
    public struct POINT { public int X; public int Y; }

    static void RestoreGameFocus(IntPtr gameHwnd) {
        if (gameHwnd == IntPtr.Zero || !IsWindow(gameHwnd)) return;
        IntPtr curFg = GetForegroundWindow();
        if (curFg == gameHwnd) return;
        uint fgPid = 0;
        uint fgTid = curFg != IntPtr.Zero ? GetWindowThreadProcessId(curFg, out fgPid) : 0;
        uint myTid = GetCurrentThreadId();
        bool attached = false;
        try {
            if (fgTid != 0 && fgTid != myTid) {
                attached = AttachThreadInput(myTid, fgTid, true);
            }
            SetForegroundWindow(gameHwnd);
        } catch { }
        finally {
            if (attached) {
                try { AttachThreadInput(myTid, fgTid, false); } catch { }
            }
        }
    }

    const uint PROCESS_QUERY_LIMITED_INFORMATION = 0x1000;
    const uint CF_UNICODETEXT = 13;
    const uint GMEM_MOVEABLE = 0x0002;
    const uint SWP_NOSIZE = 0x0001;
    const uint SWP_NOMOVE = 0x0002;
    const uint SWP_NOACTIVATE = 0x0010;

    static string GetProcessPath(uint pid) {
        IntPtr h = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, false, pid);
        if (h == IntPtr.Zero) return null;
        try {
            StringBuilder sb = new StringBuilder(2048);
            uint size = (uint)sb.Capacity;
            if (QueryFullProcessImageNameW(h, 0, sb, ref size)) {
                return sb.ToString(0, (int)size);
            }
            return null;
        } finally {
            CloseHandle(h);
        }
    }

    static bool HasCred(string target) {
        if (string.IsNullOrEmpty(target)) return false;
        IntPtr ptr;
        if (CredRead(target, 1, 0, out ptr)) { CredFree(ptr); return true; }
        return false;
    }

    static string ReadCred(string target, string fallback) {
        IntPtr ptr;
        if (!CredRead(target, 1, 0, out ptr)) {
            if (string.IsNullOrEmpty(fallback) || !CredRead(fallback, 1, 0, out ptr)) return null;
        }
        try {
            CREDENTIAL c = (CREDENTIAL)Marshal.PtrToStructure(ptr, typeof(CREDENTIAL));
            if (c.CredentialBlobSize == 0 || c.CredentialBlob == IntPtr.Zero) return "";
            byte[] bytes = new byte[c.CredentialBlobSize];
            Marshal.Copy(c.CredentialBlob, bytes, 0, bytes.Length);
            string s = Encoding.Unicode.GetString(bytes);
            Array.Clear(bytes, 0, bytes.Length);
            return s;
        } finally {
            CredFree(ptr);
        }
    }

    static bool WriteCred(string target, string user, string password) {
        byte[] bytes = Encoding.Unicode.GetBytes(password ?? "");
        IntPtr blob = Marshal.AllocCoTaskMem(Math.Max(1, bytes.Length));
        try {
            if (bytes.Length > 0) Marshal.Copy(bytes, 0, blob, bytes.Length);
            CREDENTIAL cred = new CREDENTIAL();
            cred.Type = 1;
            cred.TargetName = target;
            cred.UserName = user;
            cred.CredentialBlobSize = (uint)bytes.Length;
            cred.CredentialBlob = blob;
            cred.Persist = 2;
            return CredWrite(ref cred, 0);
        } finally {
            Array.Clear(bytes, 0, bytes.Length);
            Marshal.FreeCoTaskMem(blob);
        }
    }

    static void SetDwordFormat(string name, uint val) {
        uint fmt = RegisterClipboardFormatW(name);
        if (fmt == 0) return;
        IntPtr hMem = GlobalAlloc(GMEM_MOVEABLE, (UIntPtr)4);
        if (hMem == IntPtr.Zero) return;
        IntPtr p = GlobalLock(hMem);
        if (p != IntPtr.Zero) {
            Marshal.WriteInt32(p, (int)val);
            GlobalUnlock(hMem);
            SetClipboardData(fmt, hMem);
        }
    }

    static bool SetPrivateClipboard(string text) {
        for (int attempt = 0; attempt < 10; attempt++) {
            if (OpenClipboard(IntPtr.Zero)) {
                try {
                    EmptyClipboard();
                    byte[] bytes = Encoding.Unicode.GetBytes((text ?? "") + "\0");
                    IntPtr hMem = GlobalAlloc(GMEM_MOVEABLE, (UIntPtr)bytes.Length);
                    if (hMem == IntPtr.Zero) return false;
                    IntPtr p = GlobalLock(hMem);
                    Marshal.Copy(bytes, 0, p, bytes.Length);
                    GlobalUnlock(hMem);
                    Array.Clear(bytes, 0, bytes.Length);
                    SetClipboardData(CF_UNICODETEXT, hMem);
                    SetDwordFormat("ExcludeClipboardContentFromMonitorProcessing", 1);
                    SetDwordFormat("CanIncludeInClipboardHistory", 0);
                    SetDwordFormat("CanUploadToCloudClipboard", 0);
                    return true;
                } finally {
                    CloseClipboard();
                }
            }
            Thread.Sleep(25);
        }
        return false;
    }

    static void ClearClipboardSafe() {
        for (int attempt = 0; attempt < 8; attempt++) {
            if (OpenClipboard(IntPtr.Zero)) {
                EmptyClipboard();
                CloseClipboard();
                return;
            }
            Thread.Sleep(25);
        }
    }

    static AutomationElement FindRiotAutomationWindow(string riotDirNorm) {
        var riotPids = new HashSet<int>();
        foreach (Process p in Process.GetProcesses()) {
            try {
                string pn = (p.ProcessName ?? "").ToLowerInvariant();
                if (pn == "riot client" || pn == "riotclientux") {
                    if (string.IsNullOrEmpty(riotDirNorm)) {
                        riotPids.Add(p.Id);
                    } else {
                        string exe = GetProcessPath((uint)p.Id);
                        if (string.IsNullOrEmpty(exe) || exe.ToLowerInvariant().Replace('/', '\\').StartsWith(riotDirNorm)) {
                            riotPids.Add(p.Id);
                        }
                    }
                }
            } catch { }
        }
        if (riotPids.Count == 0) return null;

        try {
            Condition winCond = new PropertyCondition(AutomationElement.ClassNameProperty, "Chrome_WidgetWin_1");
            AutomationElementCollection wins = AutomationElement.RootElement.FindAll(TreeScope.Children, winCond);
            if (wins == null) return null;
            foreach (AutomationElement w in wins) {
                try {
                    if (riotPids.Contains(w.Current.ProcessId)) return w;
                } catch { }
            }
        } catch { }
        return null;
    }

    static void TuckBehind(IntPtr hWnd, Dictionary<string, object> req) {
        if (hWnd == IntPtr.Zero) return;
        bool tuck = req.ContainsKey("tuck") && Convert.ToBoolean(req["tuck"]);
        if (!tuck) return;
        if (IsIconic(hWnd)) {
            ShowWindow(hWnd, 4); // SW_SHOWNOACTIVATE : restaure sans jamais voler le focus
            Thread.Sleep(120);
        }
        int coverW = req.ContainsKey("coverW") ? Convert.ToInt32(req["coverW"]) : 0;
        int coverH = req.ContainsKey("coverH") ? Convert.ToInt32(req["coverH"]) : 0;
        if (coverW > 300 && coverH > 300) {
            int coverX = Convert.ToInt32(req["coverX"]);
            int coverY = Convert.ToInt32(req["coverY"]);
            RECT r;
            if (GetWindowRect(hWnd, out r)) {
                int rw = Math.Max(400, r.Right - r.Left);
                int rh = Math.Max(400, r.Bottom - r.Top);
                int tx = coverX + Math.Max(12, (coverW - rw) / 2);
                int ty = coverY + Math.Max(12, (coverH - rh) / 2);
                SetWindowPos(hWnd, new IntPtr(1), tx, ty, 0, 0, SWP_NOSIZE | SWP_NOACTIVATE);
                return;
            }
        }
        SetWindowPos(hWnd, new IntPtr(1), 0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE);
    }

    static bool FindLoginControls(AutomationElement riotWin, out AutomationElement userEdit, out AutomationElement passEdit) {
        userEdit = null;
        passEdit = null;
        if (riotWin == null) return false;
        try {
            Condition editType = new PropertyCondition(AutomationElement.ControlTypeProperty, ControlType.Edit);
            Condition uCond = new AndCondition(editType, new PropertyCondition(AutomationElement.AutomationIdProperty, "username"));
            Condition pCond = new AndCondition(editType, new PropertyCondition(AutomationElement.AutomationIdProperty, "password"));
            userEdit = riotWin.FindFirst(TreeScope.Descendants, uCond);
            passEdit = riotWin.FindFirst(TreeScope.Descendants, pCond);
            if (userEdit != null && passEdit != null) return true;

            AutomationElementCollection edits = riotWin.FindAll(TreeScope.Descendants, editType);
            if (edits != null && edits.Count >= 2) {
                foreach (AutomationElement e in edits) {
                    bool isPw = false;
                    try { isPw = e.Current.IsPassword; } catch { continue; }
                    if (!isPw && userEdit == null) userEdit = e;
                    else if (isPw && passEdit == null) passEdit = e;
                }
            }
            return userEdit != null && passEdit != null;
        } catch {
            return false;
        }
    }

    static volatile int volatile_hkVk = 0;
    static volatile bool volatile_hkCtrl = false;
    static volatile bool volatile_hkAlt = false;
    static volatile bool volatile_hkShift = false;
    // 2e raccourci : replier / déplier la barre des têtes de champions
    static volatile int volatile_hk2Vk = 0;
    static volatile bool volatile_hk2Ctrl = false;
    static volatile bool volatile_hk2Alt = false;
    static volatile bool volatile_hk2Shift = false;

    static void ReadHotkey2(Dictionary<string, object> m) {
        volatile_hk2Vk = m.ContainsKey("vk2") ? Convert.ToInt32(m["vk2"]) : 0;
        volatile_hk2Ctrl = m.ContainsKey("ctrl2") && Convert.ToBoolean(m["ctrl2"]);
        volatile_hk2Alt = m.ContainsKey("alt2") && Convert.ToBoolean(m["alt2"]);
        volatile_hk2Shift = m.ContainsKey("shift2") && Convert.ToBoolean(m["shift2"]);
    }

    static int Main() {
        Console.InputEncoding = Encoding.UTF8;
        Console.OutputEncoding = Encoding.UTF8;
        var ser = new JavaScriptSerializer();
        string raw = Console.In.ReadLine();
        if (string.IsNullOrEmpty(raw)) return 0;
        var req = ser.Deserialize<Dictionary<string, object>>(raw);
        string cmd = Convert.ToString(req["cmd"]);

        if (cmd == "check") {
            var arr = req["targets"] as System.Collections.ArrayList;
            var res = new List<bool>();
            if (arr != null) foreach (var item in arr) res.Add(HasCred(Convert.ToString(item)));
            Console.Write(ser.Serialize(new Dictionary<string, object> { { "ok", true }, { "results", res } }));
            return 0;
        }
        if (cmd == "set") {
            bool ok = WriteCred(Convert.ToString(req["target"]), Convert.ToString(req["user"]), Convert.ToString(req["password"]));
            Console.Write(ser.Serialize(new Dictionary<string, object> { { "ok", ok } }));
            return 0;
        }
        if (cmd == "delete") {
            CredDelete(Convert.ToString(req["target"]), 1, 0);
            if (req.ContainsKey("fallback") && req["fallback"] != null) CredDelete(Convert.ToString(req["fallback"]), 1, 0);
            Console.Write(ser.Serialize(new Dictionary<string, object> { { "ok", true } }));
            return 0;
        }
        if (cmd == "copy_secret") {
            string pw = ReadCred(Convert.ToString(req["target"]), req.ContainsKey("fallback") ? Convert.ToString(req["fallback"]) : null);
            if (pw == null) {
                Console.Write(ser.Serialize(new Dictionary<string, object> { { "ok", false }, { "code", "no_password" } }));
                return 0;
            }
            bool ok = SetPrivateClipboard(pw);
            Console.Write(ser.Serialize(new Dictionary<string, object> { { "ok", ok } }));
            return 0;
        }
        if (cmd == "clear_clipboard") {
            ClearClipboardSafe();
            Console.Write(ser.Serialize(new Dictionary<string, object> { { "ok", true } }));
            return 0;
        }
        if (cmd == "check_window") {
            string riotDir = req.ContainsKey("riotDir") ? Convert.ToString(req["riotDir"]).ToLowerInvariant().Replace('/', '\\') : "";
            AutomationElement w = FindRiotAutomationWindow(riotDir);
            bool formReady = false;
            if (w != null) {
                try { TuckBehind(new IntPtr(w.Current.NativeWindowHandle), req); } catch { }
                AutomationElement uEl, pEl;
                formReady = FindLoginControls(w, out uEl, out pEl);
            }
            Console.Write(ser.Serialize(new Dictionary<string, object> { { "ok", w != null }, { "formReady", formReady } }));
            return 0;
        }
        if (cmd == "inspect_form") {
            string riotDir = req.ContainsKey("riotDir") ? Convert.ToString(req["riotDir"]).ToLowerInvariant().Replace('/', '\\') : "";
            AutomationElement w = FindRiotAutomationWindow(riotDir);
            if (w == null) {
                Console.Write(ser.Serialize(new Dictionary<string, object> { { "ok", false } }));
                return 0;
            }
            AutomationElement uEl, pEl;
            bool hasUserPass = FindLoginControls(w, out uEl, out pEl);
            int docCount = 0;
            try {
                AutomationElementCollection docs = w.FindAll(TreeScope.Descendants, new PropertyCondition(AutomationElement.ControlTypeProperty, ControlType.Document));
                if (docs != null) docCount = docs.Count;
            } catch { }
            Console.Write(ser.Serialize(new Dictionary<string, object> {
                { "ok", true },
                { "hasUserPass", hasUserPass },
                { "docCount", docCount }
            }));
            return 0;
        }
        if (cmd == "clear_form") {
            string riotDir = req.ContainsKey("riotDir") ? Convert.ToString(req["riotDir"]).ToLowerInvariant().Replace('/', '\\') : "";
            AutomationElement w = FindRiotAutomationWindow(riotDir);
            if (w != null) {
                AutomationElement uEl, pEl;
                if (FindLoginControls(w, out uEl, out pEl)) {
                    object uObj, pObj;
                    if (uEl.TryGetCurrentPattern(ValuePattern.Pattern, out uObj)) { try { ((ValuePattern)uObj).SetValue(""); } catch { } }
                    if (pEl.TryGetCurrentPattern(ValuePattern.Pattern, out pObj)) { try { ((ValuePattern)pObj).SetValue(""); } catch { } }
                }
            }
            Console.Write(ser.Serialize(new Dictionary<string, object> { { "ok", true } }));
            return 0;
        }
        if (cmd == "hide_riot") {
            string riotDir = req.ContainsKey("riotDir") ? Convert.ToString(req["riotDir"]).ToLowerInvariant().Replace('/', '\\') : "";
            AutomationElement w = FindRiotAutomationWindow(riotDir);
            if (w != null) {
                try {
                    IntPtr h = new IntPtr(w.Current.NativeWindowHandle);
                    if (h != IntPtr.Zero) ShowWindow(h, 0);
                } catch { }
            }
            Console.Write(ser.Serialize(new Dictionary<string, object> { { "ok", true } }));
            return 0;
        }
        if (cmd == "show_riot") {
            string riotDir = req.ContainsKey("riotDir") ? Convert.ToString(req["riotDir"]).ToLowerInvariant().Replace('/', '\\') : "";
            AutomationElement w = FindRiotAutomationWindow(riotDir);
            if (w != null) {
                try {
                    IntPtr h = new IntPtr(w.Current.NativeWindowHandle);
                    if (h != IntPtr.Zero) {
                        ShowWindow(h, 9);
                        SetWindowPos(h, IntPtr.Zero, 0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE);
                    }
                } catch { }
            }
            Console.Write(ser.Serialize(new Dictionary<string, object> { { "ok", true } }));
            return 0;
        }
        if (cmd == "fill_and_submit") {
            string pw = ReadCred(Convert.ToString(req["target"]), req.ContainsKey("fallback") ? Convert.ToString(req["fallback"]) : null);
            if (pw == null) {
                Console.Write(ser.Serialize(new Dictionary<string, object> { { "ok", false }, { "code", "no_password" } }));
                return 0;
            }
            string accountId = Convert.ToString(req["accountId"]);
            string riotDir = req.ContainsKey("riotDir") ? Convert.ToString(req["riotDir"]).ToLowerInvariant().Replace('/', '\\') : "";
            AutomationElement riotWin = FindRiotAutomationWindow(riotDir);
            if (riotWin == null) {
                Console.Write(ser.Serialize(new Dictionary<string, object> { { "ok", false }, { "code", "window_not_ready" } }));
                return 0;
            }
            try { TuckBehind(new IntPtr(riotWin.Current.NativeWindowHandle), req); } catch { }

            AutomationElement userEdit = null;
            AutomationElement passEdit = null;
            for (int attempt = 0; attempt < 6; attempt++) {
                if (FindLoginControls(riotWin, out userEdit, out passEdit)) break;
                Thread.Sleep(180);
            }
            if (userEdit == null || passEdit == null) {
                Console.Write(ser.Serialize(new Dictionary<string, object> { { "ok", false }, { "code", "form_not_ready" } }));
                return 0;
            }

            object uPatObj, pPatObj;
            if (!userEdit.TryGetCurrentPattern(ValuePattern.Pattern, out uPatObj) ||
                !passEdit.TryGetCurrentPattern(ValuePattern.Pattern, out pPatObj)) {
                Console.Write(ser.Serialize(new Dictionary<string, object> { { "ok", false }, { "code", "pattern_unavailable" } }));
                return 0;
            }
            ValuePattern uVp = (ValuePattern)uPatObj;
            ValuePattern pVp = (ValuePattern)pPatObj;

            Condition btnCond = new PropertyCondition(AutomationElement.ControlTypeProperty, ControlType.Button);
            var disabledBefore = new List<AutomationElement>();
            AutomationElementCollection btns0 = riotWin.FindAll(TreeScope.Descendants, btnCond);
            if (btns0 != null) {
                foreach (AutomationElement b in btns0) {
                    try { if (!b.Current.IsEnabled) disabledBefore.Add(b); } catch { }
                }
            }
            if (disabledBefore.Count == 0) {
                try { uVp.SetValue(""); pVp.SetValue(""); } catch { }
                Thread.Sleep(140);
                AutomationElementCollection btnsCleared = riotWin.FindAll(TreeScope.Descendants, btnCond);
                if (btnsCleared != null) {
                    foreach (AutomationElement b in btnsCleared) {
                        try { if (!b.Current.IsEnabled) disabledBefore.Add(b); } catch { }
                    }
                }
            }

            uVp.SetValue(accountId);
            pVp.SetValue(pw);
            Thread.Sleep(60);
            try {
                if (uVp.Current.Value != accountId) {
                    uVp.SetValue(accountId);
                    pVp.SetValue(pw);
                }
            } catch { }

            double passBottom = 0;
            try {
                System.Windows.Rect pr = passEdit.Current.BoundingRectangle;
                if (!pr.IsEmpty) passBottom = pr.Bottom;
            } catch { }

            AutomationElement submitBtn = null;
            for (int poll = 0; poll < 14; poll++) {
                Thread.Sleep(90);
                foreach (AutomationElement cand in disabledBefore) {
                    try {
                        object invObj;
                        if (cand.Current.IsEnabled && cand.TryGetCurrentPattern(InvokePattern.Pattern, out invObj)) {
                            submitBtn = cand;
                            break;
                        }
                    } catch { }
                }
                if (submitBtn != null) break;

                AutomationElementCollection btnsNow = riotWin.FindAll(TreeScope.Descendants, btnCond);
                if (btnsNow != null) {
                    int stillDisabled = 0;
                    AutomationElement bestBelow = null;
                    double bestTop = -1;
                    foreach (AutomationElement b in btnsNow) {
                        try {
                            if (!b.Current.IsEnabled) { stillDisabled++; continue; }
                            object invObj;
                            if (!b.TryGetCurrentPattern(InvokePattern.Pattern, out invObj)) continue;
                            string bName = (b.Current.Name ?? "").Trim();
                            if (bName.Length > 0) continue;
                            System.Windows.Rect br = b.Current.BoundingRectangle;
                            if (!br.IsEmpty && passBottom > 0 && br.Top >= passBottom - 6) {
                                if (br.Top >= bestTop) {
                                    bestTop = br.Top;
                                    bestBelow = b;
                                }
                            }
                        } catch { }
                    }
                    if (stillDisabled == 0 && bestBelow != null && poll >= 2) {
                        submitBtn = bestBelow;
                        break;
                    }
                }
            }

            if (submitBtn == null) {
                try { uVp.SetValue(""); pVp.SetValue(""); } catch { }
                Console.Write(ser.Serialize(new Dictionary<string, object> { { "ok", false }, { "code", "submit_not_found" } }));
                return 0;
            }

            ((InvokePattern)submitBtn.GetCurrentPattern(InvokePattern.Pattern)).Invoke();
            Thread.Sleep(120);
            Console.Write(ser.Serialize(new Dictionary<string, object> { { "ok", true }, { "code", "submitted" } }));
            return 0;
        }
        if (cmd == "watch_focus") {
            int appPid = req.ContainsKey("appPid") ? Convert.ToInt32(req["appPid"]) : 0;
            volatile_hkVk = req.ContainsKey("vk") ? Convert.ToInt32(req["vk"]) : 0;
            volatile_hkCtrl = req.ContainsKey("ctrl") && Convert.ToBoolean(req["ctrl"]);
            volatile_hkAlt = req.ContainsKey("alt") && Convert.ToBoolean(req["alt"]);
            volatile_hkShift = req.ContainsKey("shift") && Convert.ToBoolean(req["shift"]);
            ReadHotkey2(req);

            string lastState = "";
            IntPtr lastGameHwnd = IntPtr.Zero;
            bool wasHkDown = false;
            bool wasHk2Down = false;
            bool wasLDown = (GetAsyncKeyState(0x01) & 0x8000) != 0;
            bool wasRDown = (GetAsyncKeyState(0x02) & 0x8000) != 0;
            int tick = 0;
            StringBuilder clsSb = new StringBuilder(128);
            object outLock = new object();

            // Thread de commandes instantanées sur stdin (focus_game, set_hotkey) + arrêt automatique à la fermeture du parent
            Thread cmdThread = new Thread(() => {
                var cmdSer = new JavaScriptSerializer();
                try {
                    while (true) {
                        string line = Console.In.ReadLine();
                        if (line == null) {
                            Environment.Exit(0);
                            return;
                        }
                        if (line.Trim().Length == 0) continue;
                        try {
                            var msg = cmdSer.Deserialize<Dictionary<string, object>>(line);
                            string act = msg.ContainsKey("action") ? Convert.ToString(msg["action"]) : "";
                            if (act == "focus_game") {
                                RestoreGameFocus(lastGameHwnd);
                            } else if (act == "set_hotkey") {
                                volatile_hkVk = msg.ContainsKey("vk") ? Convert.ToInt32(msg["vk"]) : 0;
                                volatile_hkCtrl = msg.ContainsKey("ctrl") && Convert.ToBoolean(msg["ctrl"]);
                                volatile_hkAlt = msg.ContainsKey("alt") && Convert.ToBoolean(msg["alt"]);
                                volatile_hkShift = msg.ContainsKey("shift") && Convert.ToBoolean(msg["shift"]);
                                ReadHotkey2(msg);
                            }
                        } catch { }
                    }
                } catch {
                    Environment.Exit(0);
                }
            });
            cmdThread.IsBackground = true;
            cmdThread.Start();

            while (true) {
                int curVk = volatile_hkVk;
                // 1) Lecture matérielle directe du raccourci (fonctionne même sous DirectInput / Vanguard en pleine game)
                if (curVk > 0) {
                    bool keyDown = (GetAsyncKeyState(curVk) & 0x8000) != 0;
                    if (keyDown && !wasHkDown) {
                        bool ctrlDown = (GetAsyncKeyState(0x11) & 0x8000) != 0;
                        bool altDown = (GetAsyncKeyState(0x12) & 0x8000) != 0;
                        bool shiftDown = (GetAsyncKeyState(0x10) & 0x8000) != 0;
                        if (volatile_hkCtrl == ctrlDown && volatile_hkAlt == altDown && volatile_hkShift == shiftDown) {
                            lock (outLock) {
                                Console.WriteLine(ser.Serialize(new Dictionary<string, object> {
                                    { "hotkey", true },
                                    { "focus", lastState }
                                }));
                                Console.Out.Flush();
                            }
                        }
                    }
                    wasHkDown = keyDown;
                }
                int curVk2 = volatile_hk2Vk;
                if (curVk2 > 0) {
                    bool key2Down = (GetAsyncKeyState(curVk2) & 0x8000) != 0;
                    if (key2Down && !wasHk2Down) {
                        bool ctrlDown = (GetAsyncKeyState(0x11) & 0x8000) != 0;
                        bool altDown = (GetAsyncKeyState(0x12) & 0x8000) != 0;
                        bool shiftDown = (GetAsyncKeyState(0x10) & 0x8000) != 0;
                        if (volatile_hk2Ctrl == ctrlDown && volatile_hk2Alt == altDown && volatile_hk2Shift == shiftDown) {
                            lock (outLock) {
                                Console.WriteLine(ser.Serialize(new Dictionary<string, object> {
                                    { "hotkey2", true },
                                    { "focus", lastState }
                                }));
                                Console.Out.Flush();
                            }
                        }
                    }
                    wasHk2Down = key2Down;
                }

                // 2) Détection matérielle des clics souris gauche/droit pour l'overlay (secours 100 % fiable si DirectX intercepte le message)
                bool lDown = (GetAsyncKeyState(0x01) & 0x8000) != 0;
                if (lDown && !wasLDown) {
                    POINT pt;
                    if (GetCursorPos(out pt)) {
                        lock (outLock) {
                            Console.WriteLine(ser.Serialize(new Dictionary<string, object> {
                                { "mouse", "left" },
                                { "x", pt.X },
                                { "y", pt.Y },
                                { "focus", lastState }
                            }));
                            Console.Out.Flush();
                        }
                    }
                }
                wasLDown = lDown;

                bool rDown = (GetAsyncKeyState(0x02) & 0x8000) != 0;
                if (rDown && !wasRDown) {
                    POINT pt;
                    if (GetCursorPos(out pt)) {
                        lock (outLock) {
                            Console.WriteLine(ser.Serialize(new Dictionary<string, object> {
                                { "mouse", "right" },
                                { "x", pt.X },
                                { "y", pt.Y },
                                { "focus", lastState }
                            }));
                            Console.Out.Flush();
                        }
                    }
                }
                wasRDown = rDown;

                // 3) Détection de la fenêtre au premier plan sans Process.GetProcessById (compatible Riot Vanguard)
                if (tick % 12 == 0) {
                    string fg = "other";
                    try {
                        IntPtr h = GetForegroundWindow();
                        if (h != IntPtr.Zero) {
                            clsSb.Length = 0;
                            int cn = GetClassNameW(h, clsSb, clsSb.Capacity);
                            string cls = cn > 0 ? clsSb.ToString(0, cn) : "";
                            if (cls == "RiotWindowClass") {
                                fg = "game";
                                lastGameHwnd = h;
                            } else {
                                uint pid = 0;
                                GetWindowThreadProcessId(h, out pid);
                                if (pid > 0) {
                                    if (appPid > 0 && pid == (uint)appPid) {
                                        fg = "app";
                                    } else {
                                        string exe = GetProcessPath(pid);
                                        if (!string.IsNullOrEmpty(exe)) {
                                            string fn = Path.GetFileName(exe).ToLowerInvariant();
                                            if (fn == "league of legends.exe") {
                                                fg = "game";
                                                lastGameHwnd = h;
                                            } else if (fn == "jirol.exe" || fn == "electron.exe") {
                                                fg = "app";
                                            }
                                        }
                                    }
                                }
                            }
                        } else if (lastState == "game" && lastGameHwnd != IntPtr.Zero && IsWindow(lastGameHwnd)) {
                            fg = "game";
                        }
                    } catch {
                        fg = "other";
                    }
                    if (fg != lastState) {
                        lastState = fg;
                        lock (outLock) {
                            Console.WriteLine(ser.Serialize(new Dictionary<string, object> { { "focus", fg } }));
                            Console.Out.Flush();
                        }
                    }
                }
                tick++;
                Thread.Sleep(12);
            }
        }
        Console.Write(ser.Serialize(new Dictionary<string, object> { { "ok", false }, { "code", "unknown_cmd" } }));
        return 0;
    }
}
