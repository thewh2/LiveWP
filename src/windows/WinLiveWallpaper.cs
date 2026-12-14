using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.Globalization;
using System.IO;
using System.Reflection;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;
using System.Web.Script.Serialization;
using System.Windows;
using System.Windows.Media;
using System.Windows.Media.Imaging;
using System.Windows.Threading;
using Microsoft.Win32;
using Windows.Storage;
using Windows.System.UserProfile;
using WinForms = System.Windows.Forms;

namespace LiveXP.WindowsEngine
{
    public class WallpaperConfig
    {
        public string videoPath = "";
        public bool isMuted = true;
        public double volume = 0.75;
        public string videoGravity = "resizeAspectFill";
        public bool autostart = true;
        public bool isEnabled = true;
        public string lockScreenImage = "";
        public string lockScreenSource = "";
        public bool isLockScreenCustom = false;
        public string originalWallpaper = "";
        public string originalLockScreen = "";
        public string ambientAudioPath = "";

        public static WallpaperConfig Default(string currentVideoPath, string lockScreenImagePath)
        {
            return new WallpaperConfig
            {
                videoPath = currentVideoPath,
                isMuted = true,
                volume = 0.75,
                videoGravity = "resizeAspectFill",
                autostart = true,
                isEnabled = true,
                lockScreenImage = lockScreenImagePath,
                lockScreenSource = "",
                isLockScreenCustom = false,
                originalWallpaper = "",
                originalLockScreen = "",
                ambientAudioPath = ""
            };
        }
    }

    internal static class NativeMethods
    {
        public delegate bool EnumWindowsProc(IntPtr hWnd, IntPtr lParam);

        public const int GWL_STYLE = -16;
        public const int GWL_EXSTYLE = -20;

        public const int WS_CHILD = 0x40000000;
        public const int WS_POPUP = unchecked((int)0x80000000);
        public const int WS_EX_TOOLWINDOW = 0x00000080;
        public const int WS_EX_NOACTIVATE = 0x08000000;
        public const int WS_EX_TRANSPARENT = 0x00000020;

        public const int WM_NCHITTEST = 0x0084;
        public const int HTTRANSPARENT = -1;
        public const uint GW_HWNDPREV = 3;

        public const uint SWP_NOSIZE = 0x0001;
        public const uint SWP_NOMOVE = 0x0002;
        public const uint SWP_NOZORDER = 0x0004;
        public const uint SWP_NOACTIVATE = 0x0010;
        public const uint SWP_FRAMECHANGED = 0x0020;
        public const uint SWP_SHOWWINDOW = 0x0040;

        public const uint SMTO_NORMAL = 0x0000;
        public const uint SPI_SETDESKWALLPAPER = 0x0014;
        public const uint SPIF_UPDATEINIFILE = 0x01;
        public const uint SPIF_SENDCHANGE = 0x02;

        [StructLayout(LayoutKind.Sequential)]
        public struct RECT
        {
            public int Left;
            public int Top;
            public int Right;
            public int Bottom;
        }

        [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
        public struct STARTUPINFO
        {
            public int cb;
            public string lpReserved;
            public string lpDesktop;
            public string lpTitle;
            public int dwX;
            public int dwY;
            public int dwXSize;
            public int dwYSize;
            public int dwXCountChars;
            public int dwYCountChars;
            public int dwFillAttribute;
            public int dwFlags;
            public short wShowWindow;
            public short cbReserved2;
            public IntPtr lpReserved2;
            public IntPtr hStdInput;
            public IntPtr hStdOutput;
            public IntPtr hStdError;
        }

        [StructLayout(LayoutKind.Sequential)]
        public struct PROCESS_INFORMATION
        {
            public IntPtr hProcess;
            public IntPtr hThread;
            public int dwProcessId;
            public int dwThreadId;
        }

        [DllImport("user32.dll", SetLastError = true)]
        public static extern bool SetProcessDpiAwarenessContext(IntPtr dpiContext);

        [DllImport("user32.dll")]
        public static extern bool SetProcessDPIAware();

        [DllImport("user32.dll", CharSet = CharSet.Auto)]
        public static extern IntPtr FindWindow(string lpClassName, string lpWindowName);

        [DllImport("user32.dll", CharSet = CharSet.Auto)]
        public static extern IntPtr FindWindowEx(IntPtr hwndParent, IntPtr hwndChildAfter, string lpszClass, string lpszWindow);

        [DllImport("user32.dll", SetLastError = true)]
        public static extern IntPtr SendMessageTimeout(
            IntPtr hWnd,
            uint Msg,
            UIntPtr wParam,
            IntPtr lParam,
            uint fuFlags,
            uint uTimeout,
            out UIntPtr lpdwResult
        );

        [DllImport("user32.dll")]
        public static extern bool EnumWindows(EnumWindowsProc lpEnumFunc, IntPtr lParam);

        [DllImport("user32.dll")]
        public static extern IntPtr SetParent(IntPtr hWndChild, IntPtr hWndNewParent);

        [DllImport("user32.dll")]
        public static extern IntPtr GetParent(IntPtr hWnd);

        [DllImport("user32.dll")]
        public static extern bool IsWindow(IntPtr hWnd);

        [DllImport("user32.dll")]
        public static extern int GetWindowLong(IntPtr hWnd, int nIndex);

        [DllImport("user32.dll")]
        public static extern int SetWindowLong(IntPtr hWnd, int nIndex, int dwNewLong);

        [DllImport("user32.dll")]
        public static extern bool SetWindowPos(IntPtr hWnd, IntPtr hWndInsertAfter, int X, int Y, int cx, int cy, uint uFlags);

        [DllImport("user32.dll")]
        public static extern IntPtr GetWindow(IntPtr hWnd, uint uCmd);

        [DllImport("user32.dll", CharSet = CharSet.Auto)]
        public static extern bool SystemParametersInfo(uint uiAction, uint uiParam, string pvParam, uint fWinIni);

        [DllImport("kernel32.dll", SetLastError = true, CharSet = CharSet.Unicode)]
        public static extern bool CreateProcess(
            string lpApplicationName,
            string lpCommandLine,
            IntPtr lpProcessAttributes,
            IntPtr lpThreadAttributes,
            bool bInheritHandles,
            uint dwCreationFlags,
            IntPtr lpEnvironment,
            string lpCurrentDirectory,
            ref STARTUPINFO lpStartupInfo,
            out PROCESS_INFORMATION lpProcessInformation
        );

        [DllImport("kernel32.dll", SetLastError = true)]
        public static extern bool CloseHandle(IntPtr hObject);

        public static bool LaunchDetached(string exePath, string arguments)
        {
            const uint DETACHED_PROCESS = 0x00000008;
            const uint CREATE_NEW_PROCESS_GROUP = 0x00000200;
            const uint CREATE_NO_WINDOW = 0x08000000;
            const int STARTF_USESHOWWINDOW = 0x00000001;

            var si = new STARTUPINFO();
            si.cb = Marshal.SizeOf(typeof(STARTUPINFO));
            si.dwFlags = STARTF_USESHOWWINDOW;
            si.wShowWindow = 0;

            string cmdLine = string.Format("\"{0}\" {1}", exePath, arguments);
            PROCESS_INFORMATION pi;
            bool ok = CreateProcess(
                null,
                cmdLine,
                IntPtr.Zero,
                IntPtr.Zero,
                false,
                DETACHED_PROCESS | CREATE_NEW_PROCESS_GROUP | CREATE_NO_WINDOW,
                IntPtr.Zero,
                Path.GetDirectoryName(exePath),
                ref si,
                out pi
            );
            if (ok)
            {
                CloseHandle(pi.hThread);
                CloseHandle(pi.hProcess);
            }
            return ok;
        }

        public static void EnablePerMonitorDpi()
        {
            try
            {
                if (!SetProcessDpiAwarenessContext(new IntPtr(-4)))
                {
                    SetProcessDPIAware();
                }
            }
            catch
            {
                try { SetProcessDPIAware(); } catch { }
            }
        }
    }

    internal static class EnginePaths
    {
        public const string RunValueName = "LiveXPWallpaper";
        public const string RunRegistryPath = @"Software\Microsoft\Windows\CurrentVersion\Run";
        public const string DesktopRegistryPath = @"Control Panel\Desktop";

        public static readonly string ConfigDir = EnsureConfigDir();
        public static readonly string ConfigFile = Path.Combine(ConfigDir, "config.json");
        public static readonly string CurrentVideoFile = Path.Combine(ConfigDir, "current.mp4");
        public static readonly string LockScreenImageFile = Path.Combine(ConfigDir, "lockscreen.jpg");
        public static readonly string OriginalWallpaperFile = Path.Combine(ConfigDir, "original_wallpaper.txt");
        public static readonly string OriginalLockScreenFile = Path.Combine(ConfigDir, "original_lockscreen.txt");
        public static readonly string PidFile = Path.Combine(ConfigDir, "daemon.pid");
        public static readonly string LogFile = Path.Combine(ConfigDir, "daemon.log");

        private static string EnsureConfigDir()
        {
            string home = Environment.GetFolderPath(Environment.SpecialFolder.UserProfile);
            string dir = Path.Combine(home, ".config", "mac-live-wallpaper");
            Directory.CreateDirectory(dir);
            return dir;
        }

        public static string GetDaemonExecutablePath()
        {
            string self = Process.GetCurrentProcess().MainModule.FileName;
            string dir = Path.GetDirectoryName(self) ?? AppDomain.CurrentDomain.BaseDirectory;
            string daemonExe = Path.Combine(dir, "win-live-wallpaper-daemon.exe");
            return File.Exists(daemonExe) ? daemonExe : self;
        }
    }

    internal static class ConfigStore
    {
        private static readonly JavaScriptSerializer Json = new JavaScriptSerializer { MaxJsonLength = 1048576 };

        public static WallpaperConfig Load()
        {
            var def = WallpaperConfig.Default(EnginePaths.CurrentVideoFile, EnginePaths.LockScreenImageFile);
            try
            {
                if (!File.Exists(EnginePaths.ConfigFile)) return def;
                string raw = File.ReadAllText(EnginePaths.ConfigFile, Encoding.UTF8);
                var loaded = Json.Deserialize<WallpaperConfig>(raw);
                if (loaded == null) return def;

                if (string.IsNullOrEmpty(loaded.videoPath)) loaded.videoPath = EnginePaths.CurrentVideoFile;
                if (string.IsNullOrEmpty(loaded.videoGravity)) loaded.videoGravity = "resizeAspectFill";
                if (string.IsNullOrEmpty(loaded.lockScreenImage)) loaded.lockScreenImage = EnginePaths.LockScreenImageFile;
                if (loaded.volume <= 0.0 && loaded.isMuted) loaded.volume = 0.75;
                loaded.volume = Math.Max(0.0, Math.Min(1.0, loaded.volume));
                return loaded;
            }
            catch
            {
                return def;
            }
        }

        public static void Save(WallpaperConfig config)
        {
            try
            {
                string tmp = EnginePaths.ConfigFile + ".tmp";
                File.WriteAllText(tmp, Json.Serialize(config), Encoding.UTF8);
                if (File.Exists(EnginePaths.ConfigFile))
                {
                    File.Replace(tmp, EnginePaths.ConfigFile, null);
                }
                else
                {
                    File.Move(tmp, EnginePaths.ConfigFile);
                }
            }
            catch
            {
                try { File.WriteAllText(EnginePaths.ConfigFile, Json.Serialize(config), Encoding.UTF8); } catch { }
            }
        }

        public static string SerializeObject(object obj)
        {
            return Json.Serialize(obj);
        }
    }

    internal static class Logger
    {
        public static void Log(string message)
        {
            try
            {
                string line = string.Format("[{0:yyyy-MM-dd HH:mm:ss}] {1}{2}", DateTime.Now, message, Environment.NewLine);
                File.AppendAllText(EnginePaths.LogFile, line, Encoding.UTF8);
            }
            catch { }
        }
    }

    internal static class DesktopIntegration
    {
        public struct DesktopHostTarget
        {
            public IntPtr ParentHwnd;
            public IntPtr InsertAfterHwnd;
            public IntPtr ProgmanHwnd;
            public IntPtr DefViewHwnd;
            public bool IsRaisedDesktop;
        }

        public static DesktopHostTarget ResolveDesktopHost()
        {
            var target = new DesktopHostTarget();
            IntPtr progman = NativeMethods.FindWindow("Progman", null);
            target.ProgmanHwnd = progman;
            if (progman == IntPtr.Zero) return target;

            UIntPtr result;
            NativeMethods.SendMessageTimeout(
                progman,
                0x052C,
                new UIntPtr(0xD),
                new IntPtr(0x1),
                NativeMethods.SMTO_NORMAL,
                1000,
                out result
            );

            // Windows 11 24H2+ (Raised Desktop): SHELLDLL_DefView and WorkerW are both children of Progman.
            IntPtr defViewInProgman = NativeMethods.FindWindowEx(progman, IntPtr.Zero, "SHELLDLL_DefView", null);
            IntPtr childWorker = NativeMethods.FindWindowEx(progman, IntPtr.Zero, "WorkerW", null);
            if (defViewInProgman != IntPtr.Zero && childWorker != IntPtr.Zero)
            {
                target.ParentHwnd = progman;
                target.InsertAfterHwnd = defViewInProgman;
                target.DefViewHwnd = defViewInProgman;
                target.IsRaisedDesktop = true;
                return target;
            }

            // Windows 10 & Windows 11 <=23H2: WorkerW is a top-level sibling after the WorkerW hosting SHELLDLL_DefView.
            IntPtr siblingWorker = IntPtr.Zero;
            IntPtr foundDefView = IntPtr.Zero;
            NativeMethods.EnumWindows((topHandle, lParam) =>
            {
                IntPtr p = NativeMethods.FindWindowEx(topHandle, IntPtr.Zero, "SHELLDLL_DefView", null);
                if (p != IntPtr.Zero)
                {
                    foundDefView = p;
                    siblingWorker = NativeMethods.FindWindowEx(IntPtr.Zero, topHandle, "WorkerW", null);
                }
                return true;
            }, IntPtr.Zero);

            target.DefViewHwnd = foundDefView != IntPtr.Zero ? foundDefView : defViewInProgman;
            target.ParentHwnd = siblingWorker != IntPtr.Zero ? siblingWorker : progman;
            target.InsertAfterHwnd = (target.ParentHwnd == progman && target.DefViewHwnd != IntPtr.Zero) ? target.DefViewHwnd : IntPtr.Zero;
            target.IsRaisedDesktop = false;
            return target;
        }

        public static string ReadCurrentDesktopWallpaper()
        {
            try
            {
                using (var key = Registry.CurrentUser.OpenSubKey(EnginePaths.DesktopRegistryPath, false))
                {
                    return key != null ? (key.GetValue("WallPaper") as string ?? "") : "";
                }
            }
            catch
            {
                return "";
            }
        }

        public static string ReadCurrentLockScreenPath()
        {
            try
            {
                Uri uri = LockScreen.OriginalImageFile;
                if (uri != null && uri.IsFile && File.Exists(uri.LocalPath))
                {
                    return uri.LocalPath;
                }
            }
            catch { }
            return "";
        }

        public static void SaveOriginalWallpapersIfNeeded()
        {
            var config = ConfigStore.Load();
            bool changed = false;

            if (string.IsNullOrEmpty(config.originalWallpaper) || !File.Exists(config.originalWallpaper))
            {
                string currentDesk = ReadCurrentDesktopWallpaper();
                if (!string.IsNullOrEmpty(currentDesk) &&
                    File.Exists(currentDesk) &&
                    !currentDesk.StartsWith(EnginePaths.ConfigDir, StringComparison.OrdinalIgnoreCase))
                {
                    config.originalWallpaper = currentDesk;
                    changed = true;
                    try { File.WriteAllText(EnginePaths.OriginalWallpaperFile, currentDesk, Encoding.UTF8); } catch { }
                }
            }

            if (string.IsNullOrEmpty(config.originalLockScreen) || !File.Exists(config.originalLockScreen))
            {
                string currentLock = ReadCurrentLockScreenPath();
                if (!string.IsNullOrEmpty(currentLock) &&
                    File.Exists(currentLock) &&
                    !currentLock.StartsWith(EnginePaths.ConfigDir, StringComparison.OrdinalIgnoreCase))
                {
                    config.originalLockScreen = currentLock;
                    changed = true;
                    try { File.WriteAllText(EnginePaths.OriginalLockScreenFile, currentLock, Encoding.UTF8); } catch { }
                }
            }

            if (changed) ConfigStore.Save(config);
        }

        public static void SetStaticDesktopWallpaper(string imagePath)
        {
            if (string.IsNullOrEmpty(imagePath) || !File.Exists(imagePath)) return;
            try
            {
                using (var key = Registry.CurrentUser.OpenSubKey(EnginePaths.DesktopRegistryPath, true))
                {
                    if (key != null)
                    {
                        key.SetValue("WallpaperStyle", "10", RegistryValueKind.String);
                        key.SetValue("TileWallpaper", "0", RegistryValueKind.String);
                    }
                }
            }
            catch { }

            NativeMethods.SystemParametersInfo(
                NativeMethods.SPI_SETDESKWALLPAPER,
                0,
                imagePath,
                NativeMethods.SPIF_UPDATEINIFILE | NativeMethods.SPIF_SENDCHANGE
            );
        }

        public static bool SetWindowsLockScreenImage(string imagePath)
        {
            if (string.IsNullOrEmpty(imagePath) || !File.Exists(imagePath)) return false;
            try
            {
                string fullPath = Path.GetFullPath(imagePath);
                var fileOp = StorageFile.GetFileFromPathAsync(fullPath);
                StorageFile file = AwaitAsyncOperation(fileOp);
                if (file == null) return false;

                var setOp = LockScreen.SetImageFileAsync(file);
                AwaitAsyncAction(setOp);
                return true;
            }
            catch (Exception ex)
            {
                Logger.Log("LockScreen update warning: " + ex.Message);
                return false;
            }
        }

        private static T AwaitAsyncOperation<T>(Windows.Foundation.IAsyncOperation<T> op)
        {
            var done = new ManualResetEventSlim(false);
            op.Completed = (info, status) => done.Set();
            if (!done.Wait(8000)) return default(T);
            if (op.Status == Windows.Foundation.AsyncStatus.Completed)
            {
                return op.GetResults();
            }
            if (op.ErrorCode != null) throw op.ErrorCode;
            return default(T);
        }

        private static void AwaitAsyncAction(Windows.Foundation.IAsyncAction op)
        {
            var done = new ManualResetEventSlim(false);
            op.Completed = (info, status) => done.Set();
            if (!done.Wait(8000)) return;
            if (op.Status == Windows.Foundation.AsyncStatus.Error && op.ErrorCode != null)
            {
                throw op.ErrorCode;
            }
        }

        public static bool IsAutostartEnabled()
        {
            try
            {
                using (var key = Registry.CurrentUser.OpenSubKey(EnginePaths.RunRegistryPath, false))
                {
                    if (key == null) return false;
                    string val = key.GetValue(EnginePaths.RunValueName) as string;
                    return !string.IsNullOrEmpty(val);
                }
            }
            catch
            {
                return false;
            }
        }

        public static void InstallAutostart(bool silent = false)
        {
            try
            {
                string daemonPath = EnginePaths.GetDaemonExecutablePath();
                string command = string.Format("\"{0}\" daemon", daemonPath);
                using (var key = Registry.CurrentUser.CreateSubKey(EnginePaths.RunRegistryPath))
                {
                    if (key != null)
                    {
                        key.SetValue(EnginePaths.RunValueName, command, RegistryValueKind.String);
                    }
                }
                if (!silent)
                {
                    Console.WriteLine("Windows Startup registry key installed. Live wallpaper persists after closing IDE/browser and across reboots.");
                }
            }
            catch (Exception ex)
            {
                Logger.Log("InstallAutostart failed: " + ex.Message);
            }
        }

        public static void UninstallAutostart(bool silent = false)
        {
            try
            {
                using (var key = Registry.CurrentUser.OpenSubKey(EnginePaths.RunRegistryPath, true))
                {
                    if (key != null && key.GetValue(EnginePaths.RunValueName) != null)
                    {
                        key.DeleteValue(EnginePaths.RunValueName, false);
                    }
                }
                if (!silent)
                {
                    Console.WriteLine("Windows Startup registry key removed.");
                }
            }
            catch { }
        }
    }

    internal static class MediaTools
    {
        public class ProbeResult
        {
            public int width;
            public int height;
            public double durationSeconds;
            public bool hasAudio;
            public string resolution;
            public string duration;
        }

        public static string PrepareLockScreenFile()
        {
            long ts = DateTimeOffset.UtcNow.ToUnixTimeMilliseconds();
            string newPath = Path.Combine(EnginePaths.ConfigDir, string.Format("lockscreen_{0}.jpg", ts));
            try
            {
                foreach (string file in Directory.GetFiles(EnginePaths.ConfigDir, "lockscreen_*.jpg"))
                {
                    if (!string.Equals(file, newPath, StringComparison.OrdinalIgnoreCase))
                    {
                        try { File.Delete(file); } catch { }
                    }
                }
            }
            catch { }
            return newPath;
        }

        public static bool CaptureVideoFrame(string videoPath, string destImagePath)
        {
            if (string.IsNullOrEmpty(videoPath) || !File.Exists(videoPath)) return false;

            bool success = false;
            var thread = new Thread(() =>
            {
                try
                {
                    var player = new MediaPlayer();
                    player.IsMuted = true;
                    player.ScrubbingEnabled = true;

                    bool opened = false;
                    bool failed = false;
                    player.MediaOpened += (s, e) => { opened = true; };
                    player.MediaFailed += (s, e) => { failed = true; };

                    player.Open(new Uri(Path.GetFullPath(videoPath)));
                    var sw = Stopwatch.StartNew();
                    while (!opened && !failed && sw.ElapsedMilliseconds < 4000)
                    {
                        PumpDispatcher();
                        Thread.Sleep(25);
                    }

                    if (opened && player.NaturalVideoWidth > 0 && player.NaturalVideoHeight > 0)
                    {
                        double targetSec = 1.0;
                        if (player.NaturalDuration.HasTimeSpan)
                        {
                            double total = player.NaturalDuration.TimeSpan.TotalSeconds;
                            if (total > 0 && total < 1.2) targetSec = total * 0.25;
                        }
                        player.Position = TimeSpan.FromSeconds(targetSec);
                        player.Play();
                        var waitSw = Stopwatch.StartNew();
                        while (waitSw.ElapsedMilliseconds < 450)
                        {
                            PumpDispatcher();
                            Thread.Sleep(25);
                        }
                        player.Pause();

                        int w = Math.Min(3840, player.NaturalVideoWidth);
                        int h = Math.Min(2160, player.NaturalVideoHeight);
                        if (player.NaturalVideoWidth > 3840 || player.NaturalVideoHeight > 2160)
                        {
                            double scale = Math.Min(3840.0 / player.NaturalVideoWidth, 2160.0 / player.NaturalVideoHeight);
                            w = Math.Max(2, (int)Math.Round(player.NaturalVideoWidth * scale));
                            h = Math.Max(2, (int)Math.Round(player.NaturalVideoHeight * scale));
                        }

                        var drawing = new VideoDrawing { Player = player, Rect = new System.Windows.Rect(0, 0, w, h) };
                        var visual = new DrawingVisual();
                        using (var dc = visual.RenderOpen())
                        {
                            dc.DrawDrawing(drawing);
                        }

                        var rtb = new RenderTargetBitmap(w, h, 96, 96, PixelFormats.Pbgra32);
                        rtb.Render(visual);

                        var encoder = new JpegBitmapEncoder { QualityLevel = 92 };
                        encoder.Frames.Add(BitmapFrame.Create(rtb));
                        using (var fs = new FileStream(destImagePath, FileMode.Create, FileAccess.Write))
                        {
                            encoder.Save(fs);
                        }
                        success = File.Exists(destImagePath) && new FileInfo(destImagePath).Length > 1000;
                    }
                    player.Close();
                }
                catch (Exception ex)
                {
                    Logger.Log("CaptureVideoFrame error: " + ex.Message);
                }
            });
            thread.SetApartmentState(ApartmentState.STA);
            thread.Start();
            thread.Join(6000);
            return success;
        }

        public static ProbeResult ProbeVideo(string videoPath)
        {
            var result = new ProbeResult
            {
                width = 1920,
                height = 1080,
                durationSeconds = 0,
                hasAudio = false,
                resolution = "1080p FHD",
                duration = "Live Loop"
            };

            if (string.IsNullOrEmpty(videoPath) || !File.Exists(videoPath)) return result;

            var thread = new Thread(() =>
            {
                try
                {
                    var player = new MediaPlayer { IsMuted = true };
                    bool opened = false;
                    bool failed = false;
                    player.MediaOpened += (s, e) => { opened = true; };
                    player.MediaFailed += (s, e) => { failed = true; };
                    player.Open(new Uri(Path.GetFullPath(videoPath)));

                    var sw = Stopwatch.StartNew();
                    while (!opened && !failed && sw.ElapsedMilliseconds < 4000)
                    {
                        PumpDispatcher();
                        Thread.Sleep(25);
                    }

                    if (opened)
                    {
                        if (player.NaturalVideoWidth > 0 && player.NaturalVideoHeight > 0)
                        {
                            result.width = player.NaturalVideoWidth;
                            result.height = player.NaturalVideoHeight;
                            if (result.width >= 3840 || result.height >= 2160)
                            {
                                result.resolution = string.Format("{0}x{1} (4K UHD)", result.width, result.height);
                            }
                            else
                            {
                                result.resolution = string.Format("{0}x{1}", result.width, result.height);
                            }
                        }
                        if (player.NaturalDuration.HasTimeSpan)
                        {
                            result.durationSeconds = player.NaturalDuration.TimeSpan.TotalSeconds;
                            if (result.durationSeconds > 0.5)
                            {
                                result.duration = string.Format("{0}s Loop", Math.Round(result.durationSeconds));
                            }
                        }
                        result.hasAudio = player.HasAudio;
                    }
                    player.Close();
                }
                catch { }
            });
            thread.SetApartmentState(ApartmentState.STA);
            thread.Start();
            thread.Join(5000);
            return result;
        }

        public static bool PrepareVideoStill(string videoPath, string preferredThumbPath, string destPath)
        {
            var candidates = new List<string>();
            if (!string.IsNullOrEmpty(preferredThumbPath)) candidates.Add(preferredThumbPath);
            try
            {
                string dir = Path.GetDirectoryName(videoPath) ?? "";
                string baseName = Path.GetFileNameWithoutExtension(videoPath);
                candidates.Add(Path.Combine(dir, baseName + "_thumb.jpg"));
            }
            catch { }

            foreach (string c in candidates)
            {
                if (!string.IsNullOrEmpty(c) && File.Exists(c))
                {
                    try
                    {
                        File.Copy(c, destPath, true);
                        return true;
                    }
                    catch { }
                }
            }

            return CaptureVideoFrame(videoPath, destPath);
        }

        private static void PumpDispatcher()
        {
            var frame = new DispatcherFrame();
            Dispatcher.CurrentDispatcher.BeginInvoke(
                DispatcherPriority.Background,
                new DispatcherOperationCallback(arg =>
                {
                    ((DispatcherFrame)arg).Continue = false;
                    return null;
                }),
                frame
            );
            Dispatcher.PushFrame(frame);
        }
    }

    internal static class ComHelper
    {
        public static object GetProp(object target, string name)
        {
            return target.GetType().InvokeMember(name, BindingFlags.GetProperty, null, target, null);
        }

        public static void SetProp(object target, string name, object value)
        {
            target.GetType().InvokeMember(name, BindingFlags.SetProperty, null, target, new[] { value });
        }

        public static object Call(object target, string name, params object[] args)
        {
            return target.GetType().InvokeMember(name, BindingFlags.InvokeMethod, null, target, args);
        }
    }

    internal class WmpAxControl : WinForms.AxHost
    {
        public WmpAxControl() : base("6BF52A52-394A-11d3-B153-00C04F79FAA6")
        {
        }

        public object Ocx
        {
            get { return GetOcx(); }
        }

        protected override void WndProc(ref WinForms.Message m)
        {
            if (m.Msg == NativeMethods.WM_NCHITTEST)
            {
                m.Result = new IntPtr(NativeMethods.HTTRANSPARENT);
                return;
            }
            base.WndProc(ref m);
        }
    }

    internal class WallpaperForm : WinForms.Form
    {
        public WmpAxControl PlayerHost { get; private set; }
        public WinForms.Screen TargetScreen { get; set; }
        public object Ocx { get; private set; }
        public object Settings { get; private set; }
        public object ControlsObj { get; private set; }

        public WallpaperForm(WinForms.Screen screen, bool isAudioEnabled)
        {
            TargetScreen = screen;
            FormBorderStyle = WinForms.FormBorderStyle.None;
            ShowInTaskbar = false;
            StartPosition = WinForms.FormStartPosition.Manual;
            BackColor = System.Drawing.Color.Black;
            Bounds = new Rectangle(screen.Bounds.X, screen.Bounds.Y, 320, 180);

            PlayerHost = new WmpAxControl
            {
                Dock = WinForms.DockStyle.Fill
            };
            Controls.Add(PlayerHost);
        }

        protected override WinForms.CreateParams CreateParams
        {
            get
            {
                var cp = base.CreateParams;
                cp.ExStyle |= NativeMethods.WS_EX_TOOLWINDOW | NativeMethods.WS_EX_NOACTIVATE | NativeMethods.WS_EX_TRANSPARENT;
                return cp;
            }
        }

        protected override bool ShowWithoutActivation
        {
            get { return true; }
        }

        protected override void WndProc(ref WinForms.Message m)
        {
            if (m.Msg == NativeMethods.WM_NCHITTEST)
            {
                m.Result = new IntPtr(NativeMethods.HTTRANSPARENT);
                return;
            }
            base.WndProc(ref m);
        }

        public void EnsureOcxInitialized()
        {
            if (Ocx != null) return;
            var h = Handle; // force handle creation
            PlayerHost.CreateControl();
            Ocx = PlayerHost.Ocx;
            if (Ocx != null)
            {
                ComHelper.SetProp(Ocx, "uiMode", "none");
                ComHelper.SetProp(Ocx, "enableContextMenu", false);
                ComHelper.SetProp(Ocx, "stretchToFit", true);
                ComHelper.SetProp(Ocx, "windowlessVideo", false);
                ComHelper.SetProp(Ocx, "enabled", false);

                Settings = ComHelper.GetProp(Ocx, "settings");
                ControlsObj = ComHelper.GetProp(Ocx, "controls");
                if (Settings != null)
                {
                    ComHelper.SetProp(Settings, "autoStart", true);
                    ComHelper.Call(Settings, "setMode", "loop", true);
                }
            }
        }

        public void LoadVideo(string videoPath)
        {
            EnsureOcxInitialized();
            if (Ocx != null)
            {
                ComHelper.SetProp(Ocx, "URL", Path.GetFullPath(videoPath));
            }
        }

        public int GetPlayState()
        {
            if (Ocx == null) return 0;
            try
            {
                return Convert.ToInt32(ComHelper.GetProp(Ocx, "playState"), CultureInfo.InvariantCulture);
            }
            catch
            {
                return 0;
            }
        }

        public double GetPosition()
        {
            if (ControlsObj == null) return -1;
            try
            {
                return Convert.ToDouble(ComHelper.GetProp(ControlsObj, "currentPosition"), CultureInfo.InvariantCulture);
            }
            catch
            {
                return -1;
            }
        }

        public void EnsurePlaying(ref double lastPosition, ref int stallCount, string currentVideoPath)
        {
            if (Ocx == null || ControlsObj == null) return;
            int ps = GetPlayState();
            // WMP playState: 1=Stopped, 2=Paused, 8=MediaEnded, 10=Ready
            if (ps == 1 || ps == 2 || ps == 8 || ps == 10)
            {
                try
                {
                    if (ps == 8) ComHelper.SetProp(ControlsObj, "currentPosition", 0.0);
                    ComHelper.Call(ControlsObj, "play");
                }
                catch { }
                stallCount = 0;
                return;
            }

            if (ps == 3) // Playing
            {
                double pos = GetPosition();
                if (pos >= 0 && Math.Abs(pos - lastPosition) < 0.001)
                {
                    stallCount++;
                    if (stallCount >= 3)
                    {
                        Logger.Log("Watchdog detected stalled video playback; recovering.");
                        try
                        {
                            ComHelper.SetProp(ControlsObj, "currentPosition", 0.0);
                            ComHelper.Call(ControlsObj, "play");
                        }
                        catch { }
                        if (stallCount >= 5 && !string.IsNullOrEmpty(currentVideoPath) && File.Exists(currentVideoPath))
                        {
                            LoadVideo(currentVideoPath);
                            stallCount = 0;
                        }
                    }
                }
                else
                {
                    lastPosition = pos;
                    stallCount = 0;
                }
            }
        }

        public void SetPaused(bool paused)
        {
            if (ControlsObj == null) return;
            try
            {
                int ps = GetPlayState();
                if (paused && ps == 3)
                {
                    ComHelper.Call(ControlsObj, "pause");
                }
                else if (!paused && ps != 3 && ps != 9 && ps != 6)
                {
                    ComHelper.Call(ControlsObj, "play");
                }
            }
            catch { }
        }

        public void SetAudio(bool muted, int volumePercent)
        {
            if (Settings == null) return;
            try
            {
                ComHelper.SetProp(Settings, "mute", muted);
                ComHelper.SetProp(Settings, "volume", Math.Max(0, Math.Min(100, volumePercent)));
            }
            catch { }
        }

        public void ShutdownPlayer()
        {
            try
            {
                if (ControlsObj != null) ComHelper.Call(ControlsObj, "stop");
                if (Ocx != null) ComHelper.Call(Ocx, "close");
            }
            catch { }
            Ocx = null;
            Settings = null;
            ControlsObj = null;
        }
    }

    internal class WallpaperDaemonApp
    {
        private readonly WinForms.ApplicationContext _ctx = new WinForms.ApplicationContext();
        private readonly List<WallpaperForm> _hosts = new List<WallpaperForm>();
        private WinForms.Form _audioHostForm;
        private WmpAxControl _ambientControl;
        private object _ambientOcx;
        private object _ambientSettings;
        private object _ambientControls;
        private string _activeAmbientPath = "";

        private FileSystemWatcher _watcher;
        private WinForms.Timer _debounceTimer;
        private WinForms.Timer _healthTimer;
        private WinForms.Control _uiSync;

        private WallpaperConfig _config;
        private string _currentVideoPath = "";
        private DateTime _lastVideoWriteUtc = DateTime.MinValue;
        private string _lastVideoGravity = "";
        private int _lastScreenCount = 0;
        private DesktopIntegration.DesktopHostTarget _hostTarget;
        private bool _isLockedOrAsleep = false;
        private double _lastWatchdogPos = -1;
        private int _watchdogStallCount = 0;

        public WallpaperDaemonApp()
        {
            _config = ConfigStore.Load();
            _uiSync = new WinForms.Control();
            var unused = _uiSync.Handle;
        }

        public int Run()
        {
            WritePid();
            SetupEvents();
            SetupWatcher();
            SetupHealthTimer();

            LoadAndPlayCurrentWallpaper();

            WinForms.Application.ApplicationExit += (s, e) => CleanupAndRemovePid();
            WinForms.Application.Run(_ctx);
            return 0;
        }

        private void WritePid()
        {
            try
            {
                int pid = Process.GetCurrentProcess().Id;
                File.WriteAllText(EnginePaths.PidFile, pid.ToString(CultureInfo.InvariantCulture), Encoding.UTF8);
            }
            catch { }
        }

        private void CleanupAndRemovePid()
        {
            TearDownAll();
            try { if (_healthTimer != null) _healthTimer.Stop(); } catch { }
            try { if (_debounceTimer != null) _debounceTimer.Stop(); } catch { }
            try { if (_watcher != null) _watcher.Dispose(); } catch { }
            try
            {
                if (File.Exists(EnginePaths.PidFile))
                {
                    string content = File.ReadAllText(EnginePaths.PidFile, Encoding.UTF8).Trim();
                    int pid;
                    if (int.TryParse(content, out pid) && pid == Process.GetCurrentProcess().Id)
                    {
                        File.Delete(EnginePaths.PidFile);
                    }
                }
            }
            catch { }
        }

        private void SetupEvents()
        {
            SystemEvents.SessionSwitch += (s, e) =>
            {
                BeginUiInvoke(() =>
                {
                    if (e.Reason == SessionSwitchReason.SessionLock || e.Reason == SessionSwitchReason.ConsoleDisconnect)
                    {
                        _isLockedOrAsleep = true;
                        UpdatePlaybackPauseState();
                    }
                    else if (e.Reason == SessionSwitchReason.SessionUnlock || e.Reason == SessionSwitchReason.ConsoleConnect)
                    {
                        _isLockedOrAsleep = false;
                        _config = ConfigStore.Load();
                        UpdatePlaybackPauseState();
                        SyncAudioState();
                    }
                });
            };

            SystemEvents.PowerModeChanged += (s, e) =>
            {
                BeginUiInvoke(() =>
                {
                    if (e.Mode == PowerModes.Suspend)
                    {
                        _isLockedOrAsleep = true;
                        UpdatePlaybackPauseState();
                    }
                    else if (e.Mode == PowerModes.Resume)
                    {
                        _isLockedOrAsleep = false;
                        _config = ConfigStore.Load();
                        UpdatePlaybackPauseState();
                        SyncAudioState();
                    }
                });
            };

            SystemEvents.DisplaySettingsChanged += (s, e) =>
            {
                BeginUiInvoke(() =>
                {
                    if (_config.isEnabled && !string.IsNullOrEmpty(_currentVideoPath))
                    {
                        SetupWindowsAndPlayers(_currentVideoPath);
                    }
                });
            };
        }

        private void BeginUiInvoke(Action action)
        {
            try
            {
                if (_uiSync != null && !_uiSync.IsDisposed && _uiSync.IsHandleCreated)
                {
                    _uiSync.BeginInvoke(action);
                }
            }
            catch { }
        }

        private void SetupWatcher()
        {
            _debounceTimer = new WinForms.Timer { Interval = 150 };
            _debounceTimer.Tick += (s, e) =>
            {
                _debounceTimer.Stop();
                HandleConfigOrVideoChange();
            };

            _watcher = new FileSystemWatcher(EnginePaths.ConfigDir)
            {
                NotifyFilter = NotifyFilters.LastWrite | NotifyFilters.FileName | NotifyFilters.Size | NotifyFilters.CreationTime,
                EnableRaisingEvents = true
            };

            FileSystemEventHandler onChanged = (s, e) =>
            {
                string name = (e.Name ?? "").ToLowerInvariant();
                if (name == "config.json" || name == "current.mp4")
                {
                    BeginUiInvoke(() =>
                    {
                        _debounceTimer.Stop();
                        _debounceTimer.Start();
                    });
                }
            };

            _watcher.Changed += onChanged;
            _watcher.Created += onChanged;
            _watcher.Renamed += (s, e) => onChanged(s, e);
        }

        private void SetupHealthTimer()
        {
            _healthTimer = new WinForms.Timer { Interval = 1500 };
            _healthTimer.Tick += (s, e) =>
            {
                if (!_config.isEnabled || _hosts.Count == 0) return;

                int screenCount = WinForms.Screen.AllScreens.Length;
                if (screenCount != _lastScreenCount)
                {
                    SetupWindowsAndPlayers(_currentVideoPath);
                    return;
                }

                if (_hostTarget.ParentHwnd == IntPtr.Zero || !NativeMethods.IsWindow(_hostTarget.ParentHwnd))
                {
                    SetupWindowsAndPlayers(_currentVideoPath);
                    return;
                }

                for (int i = 0; i < _hosts.Count; i++)
                {
                    var host = _hosts[i];
                    if (host.IsDisposed || !host.IsHandleCreated) continue;

                    if (NativeMethods.GetParent(host.Handle) != _hostTarget.ParentHwnd)
                    {
                        SetupWindowsAndPlayers(_currentVideoPath);
                        return;
                    }

                    // Keep host directly below SHELLDLL_DefView if Explorer re-orders Progman children
                    if (_hostTarget.IsRaisedDesktop && _hostTarget.DefViewHwnd != IntPtr.Zero)
                    {
                        IntPtr expectedPrev = (i == 0) ? _hostTarget.DefViewHwnd : _hosts[i - 1].Handle;
                        IntPtr prevHwnd = NativeMethods.GetWindow(host.Handle, NativeMethods.GW_HWNDPREV);
                        if (prevHwnd != expectedPrev)
                        {
                            NativeMethods.SetWindowPos(
                                host.Handle,
                                expectedPrev,
                                0, 0, 0, 0,
                                NativeMethods.SWP_NOMOVE | NativeMethods.SWP_NOSIZE | NativeMethods.SWP_NOACTIVATE
                            );
                        }
                    }
                }

                if (!_isLockedOrAsleep && _config.isEnabled && _hosts.Count > 0)
                {
                    _hosts[0].EnsurePlaying(ref _lastWatchdogPos, ref _watchdogStallCount, _currentVideoPath);
                    for (int i = 1; i < _hosts.Count; i++)
                    {
                        double dummyPos = -1;
                        int dummyStall = 0;
                        _hosts[i].EnsurePlaying(ref dummyPos, ref dummyStall, _currentVideoPath);
                    }
                }
            };
            _healthTimer.Start();
        }

        private void UpdatePlaybackPauseState()
        {
            bool shouldPause = _isLockedOrAsleep || !_config.isEnabled;
            foreach (var host in _hosts)
            {
                host.SetPaused(shouldPause);
            }
            if (_ambientControls != null)
            {
                try { ComHelper.Call(_ambientControls, shouldPause ? "pause" : "play"); } catch { }
            }
        }

        private void HandleConfigOrVideoChange()
        {
            _config = ConfigStore.Load();
            if (!_config.isEnabled)
            {
                TearDownAll();
                _ctx.ExitThread();
                return;
            }

            string targetVideo = ResolveTargetVideo();
            if (string.IsNullOrEmpty(targetVideo) || !File.Exists(targetVideo))
            {
                TearDownAll();
                return;
            }

            DateTime writeUtc = File.GetLastWriteTimeUtc(targetVideo);
            int screenCount = WinForms.Screen.AllScreens.Length;

            if (string.Equals(_currentVideoPath, targetVideo, StringComparison.OrdinalIgnoreCase) &&
                writeUtc == _lastVideoWriteUtc &&
                _lastVideoGravity == _config.videoGravity &&
                _hosts.Count == screenCount &&
                _hosts.Count > 0)
            {
                SyncAudioState();
                return;
            }

            LoadAndPlayCurrentWallpaper();
        }

        private string ResolveTargetVideo()
        {
            if (!string.IsNullOrEmpty(_config.videoPath) && File.Exists(_config.videoPath)) return _config.videoPath;
            if (File.Exists(EnginePaths.CurrentVideoFile)) return EnginePaths.CurrentVideoFile;
            return "";
        }

        private void LoadAndPlayCurrentWallpaper()
        {
            if (!_config.isEnabled)
            {
                TearDownAll();
                return;
            }

            string targetVideo = ResolveTargetVideo();
            if (string.IsNullOrEmpty(targetVideo) || !File.Exists(targetVideo))
            {
                TearDownAll();
                return;
            }

            _currentVideoPath = targetVideo;
            _lastVideoWriteUtc = File.GetLastWriteTimeUtc(targetVideo);
            _lastVideoGravity = _config.videoGravity;
            SetupWindowsAndPlayers(targetVideo);
        }

        private void TearDownAmbientAudio()
        {
            if (_ambientOcx != null)
            {
                try
                {
                    if (_ambientControls != null) ComHelper.Call(_ambientControls, "stop");
                    ComHelper.Call(_ambientOcx, "close");
                }
                catch { }
            }
            _ambientOcx = null;
            _ambientSettings = null;
            _ambientControls = null;
            _activeAmbientPath = "";
            if (_audioHostForm != null)
            {
                try { _audioHostForm.Close(); _audioHostForm.Dispose(); } catch { }
                _audioHostForm = null;
                _ambientControl = null;
            }
        }

        private void TearDownAll()
        {
            TearDownAmbientAudio();
            foreach (var host in _hosts)
            {
                try
                {
                    host.ShutdownPlayer();
                    host.Close();
                    host.Dispose();
                }
                catch { }
            }
            _hosts.Clear();
        }

        private void SetupWindowsAndPlayers(string videoPath)
        {
            if (string.IsNullOrEmpty(videoPath) || !File.Exists(videoPath))
            {
                TearDownAll();
                return;
            }

            _hostTarget = DesktopIntegration.ResolveDesktopHost();
            if (_hostTarget.ParentHwnd == IntPtr.Zero)
            {
                Logger.Log("Unable to locate Progman or WorkerW host.");
                return;
            }

            var screens = WinForms.Screen.AllScreens;
            var virtualScreen = WinForms.SystemInformation.VirtualScreen;

            // Reuse existing host forms when switching wallpapers (zero flicker, no COM churn)
            if (_hosts.Count == screens.Length && _hosts.Count > 0 &&
                !_hosts[0].IsDisposed && _hosts[0].IsHandleCreated &&
                NativeMethods.GetParent(_hosts[0].Handle) == _hostTarget.ParentHwnd)
            {
                _lastWatchdogPos = -1;
                _watchdogStallCount = 0;
                for (int i = 0; i < _hosts.Count; i++)
                {
                    AttachAndPositionHost(_hosts[i], screens[i], virtualScreen);
                    _hosts[i].LoadVideo(videoPath);
                }
                SyncAudioState();
                if (_isLockedOrAsleep) UpdatePlaybackPauseState();
                return;
            }

            TearDownAll();
            _lastScreenCount = screens.Length;
            _lastWatchdogPos = -1;
            _watchdogStallCount = 0;

            for (int i = 0; i < screens.Length; i++)
            {
                var screen = screens[i];
                var host = new WallpaperForm(screen, i == 0);
                host.Show();
                host.EnsureOcxInitialized();
                AttachAndPositionHost(host, screen, virtualScreen);
                host.LoadVideo(videoPath);
                _hosts.Add(host);
            }

            SyncAudioState();
            if (_isLockedOrAsleep) UpdatePlaybackPauseState();
        }

        private void AttachAndPositionHost(WallpaperForm host, WinForms.Screen screen, Rectangle virtualScreen)
        {
            IntPtr hwnd = host.Handle;
            if (hwnd == IntPtr.Zero || _hostTarget.ParentHwnd == IntPtr.Zero) return;

            int style = NativeMethods.GetWindowLong(hwnd, NativeMethods.GWL_STYLE);
            style = (style & ~NativeMethods.WS_POPUP) | NativeMethods.WS_CHILD;
            NativeMethods.SetWindowLong(hwnd, NativeMethods.GWL_STYLE, style);

            int exStyle = NativeMethods.GetWindowLong(hwnd, NativeMethods.GWL_EXSTYLE);
            exStyle |= NativeMethods.WS_EX_TOOLWINDOW | NativeMethods.WS_EX_NOACTIVATE | NativeMethods.WS_EX_TRANSPARENT;
            NativeMethods.SetWindowLong(hwnd, NativeMethods.GWL_EXSTYLE, exStyle);

            if (NativeMethods.GetParent(hwnd) != _hostTarget.ParentHwnd)
            {
                NativeMethods.SetParent(hwnd, _hostTarget.ParentHwnd);
            }

            int relX = screen.Bounds.X - virtualScreen.X;
            int relY = screen.Bounds.Y - virtualScreen.Y;
            int w = screen.Bounds.Width;
            int h = screen.Bounds.Height;

            IntPtr insertAfter = _hostTarget.InsertAfterHwnd;
            uint flags = NativeMethods.SWP_NOACTIVATE | NativeMethods.SWP_FRAMECHANGED | NativeMethods.SWP_SHOWWINDOW;
            if (insertAfter == IntPtr.Zero) flags |= NativeMethods.SWP_NOZORDER;

            NativeMethods.SetWindowPos(hwnd, insertAfter, relX, relY, w, h, flags);
        }

        private void EnsureAmbientPlayer()
        {
            if (_ambientOcx != null) return;
            _audioHostForm = new WinForms.Form
            {
                FormBorderStyle = WinForms.FormBorderStyle.None,
                ShowInTaskbar = false,
                StartPosition = WinForms.FormStartPosition.Manual,
                Bounds = new Rectangle(-32000, -32000, 1, 1),
                Opacity = 0
            };
            _ambientControl = new WmpAxControl();
            _audioHostForm.Controls.Add(_ambientControl);
            var h = _audioHostForm.Handle;
            _ambientControl.CreateControl();
            _ambientOcx = _ambientControl.Ocx;
            if (_ambientOcx != null)
            {
                ComHelper.SetProp(_ambientOcx, "uiMode", "none");
                _ambientSettings = ComHelper.GetProp(_ambientOcx, "settings");
                _ambientControls = ComHelper.GetProp(_ambientOcx, "controls");
                if (_ambientSettings != null)
                {
                    ComHelper.SetProp(_ambientSettings, "autoStart", true);
                    ComHelper.Call(_ambientSettings, "setMode", "loop", true);
                }
            }
        }

        private void SyncAudioState()
        {
            bool shouldPlayAudio = _config.isEnabled && !_config.isMuted && !_isLockedOrAsleep && _config.volume > 0.001;
            int volPct = (int)Math.Round(Math.Max(0.0, Math.Min(1.0, _config.volume)) * 100.0);
            bool hasAmbientOverride = !string.IsNullOrEmpty(_config.ambientAudioPath) && File.Exists(_config.ambientAudioPath);

            if (!shouldPlayAudio)
            {
                foreach (var host in _hosts) host.SetAudio(true, 0);
                if (_ambientSettings != null)
                {
                    try { ComHelper.SetProp(_ambientSettings, "mute", true); } catch { }
                }
                return;
            }

            if (hasAmbientOverride)
            {
                foreach (var host in _hosts) host.SetAudio(true, 0);
                EnsureAmbientPlayer();
                if (_ambientOcx != null)
                {
                    if (!string.Equals(_activeAmbientPath, _config.ambientAudioPath, StringComparison.OrdinalIgnoreCase))
                    {
                        _activeAmbientPath = _config.ambientAudioPath;
                        ComHelper.SetProp(_ambientOcx, "URL", Path.GetFullPath(_config.ambientAudioPath));
                    }
                    if (_ambientSettings != null)
                    {
                        ComHelper.SetProp(_ambientSettings, "mute", false);
                        ComHelper.SetProp(_ambientSettings, "volume", volPct);
                    }
                    if (_ambientControls != null)
                    {
                        try { ComHelper.Call(_ambientControls, "play"); } catch { }
                    }
                }
            }
            else
            {
                TearDownAmbientAudio();
                for (int i = 0; i < _hosts.Count; i++)
                {
                    _hosts[i].SetAudio(i != 0, i == 0 ? volPct : 0);
                }
            }
        }
    }

    internal static class Program
    {
        [STAThread]
        static int Main(string[] args)
        {
            NativeMethods.EnablePerMonitorDpi();

            if (args.Length == 0)
            {
                PrintUsage();
                return 0;
            }

            string command = args[0].ToLowerInvariant();

            switch (command)
            {
                case "daemon":
                    var daemon = new WallpaperDaemonApp();
                    return daemon.Run();

                case "set":
                    if (args.Length < 2)
                    {
                        Console.Error.WriteLine("Usage: win-live-wallpaper set <video-path> [thumb-path]");
                        return 1;
                    }
                    return SetWallpaper(args[1], args.Length >= 3 ? args[2] : null, false);

                case "set-desktop":
                    if (args.Length < 2)
                    {
                        Console.Error.WriteLine("Usage: win-live-wallpaper set-desktop <video-path> [thumb-path]");
                        return 1;
                    }
                    return SetWallpaper(args[1], args.Length >= 3 ? args[2] : null, true);

                case "set-lockscreen":
                    if (args.Length < 2)
                    {
                        Console.Error.WriteLine("Usage: win-live-wallpaper set-lockscreen <image-or-video> [thumb-path]");
                        return 1;
                    }
                    return SetLockScreenWallpaper(args[1], args.Length >= 3 ? args[2] : null);

                case "set-audio":
                    if (args.Length < 2)
                    {
                        Console.Error.WriteLine("Usage: win-live-wallpaper set-audio <true|false> [volume 0.0-1.0]");
                        return 1;
                    }
                    {
                        var cfg = ConfigStore.Load();
                        string m = args[1].ToLowerInvariant();
                        cfg.isMuted = (m == "true" || m == "1" || m == "yes" || m == "muted");
                        double vol;
                        if (args.Length >= 3 && double.TryParse(args[2], NumberStyles.Float, CultureInfo.InvariantCulture, out vol))
                        {
                            cfg.volume = Math.Max(0.0, Math.Min(1.0, vol));
                        }
                        else if (!cfg.isMuted && cfg.volume <= 0.01)
                        {
                            cfg.volume = 0.75;
                        }
                        ConfigStore.Save(cfg);
                        Console.WriteLine("SUCCESS: Audio updated (muted={0}, volume={1})", cfg.isMuted, cfg.volume);
                        return 0;
                    }

                case "set-sound":
                    if (args.Length < 2)
                    {
                        Console.Error.WriteLine("Usage: win-live-wallpaper set-sound <audio-path|none>");
                        return 1;
                    }
                    {
                        var cfg = ConfigStore.Load();
                        string raw = args[1];
                        if (string.IsNullOrEmpty(raw) || raw == "none" || raw == "original")
                        {
                            cfg.ambientAudioPath = "";
                        }
                        else
                        {
                            string resolved = Path.GetFullPath(raw);
                            if (!File.Exists(resolved))
                            {
                                Console.Error.WriteLine("Error: Sound file not found at " + resolved);
                                return 1;
                            }
                            cfg.ambientAudioPath = resolved;
                        }
                        ConfigStore.Save(cfg);
                        Console.WriteLine("SUCCESS: Ambient sound updated");
                        return 0;
                    }

                case "mute":
                    {
                        var cfg = ConfigStore.Load();
                        cfg.isMuted = true;
                        ConfigStore.Save(cfg);
                        Console.WriteLine("SUCCESS: Desktop wallpaper audio muted");
                        return 0;
                    }

                case "unmute":
                    {
                        var cfg = ConfigStore.Load();
                        cfg.isMuted = false;
                        if (cfg.volume <= 0.01) cfg.volume = 0.75;
                        ConfigStore.Save(cfg);
                        Console.WriteLine("SUCCESS: Desktop wallpaper audio unmuted");
                        return 0;
                    }

                case "volume":
                    {
                        double vol;
                        if (args.Length < 2 || !double.TryParse(args[1], NumberStyles.Float, CultureInfo.InvariantCulture, out vol))
                        {
                            Console.Error.WriteLine("Usage: win-live-wallpaper volume <0.0-1.0>");
                            return 1;
                        }
                        var cfg = ConfigStore.Load();
                        cfg.volume = Math.Max(0.0, Math.Min(1.0, vol));
                        if (cfg.volume > 0.01) cfg.isMuted = false;
                        ConfigStore.Save(cfg);
                        Console.WriteLine("SUCCESS: Volume set to " + cfg.volume);
                        return 0;
                    }

                case "stop":
                case "disallow":
                    return StopWallpaper();

                case "allow":
                    return AllowWallpaper();

                case "sync-lockscreen":
                    return SyncLockScreen();

                case "status":
                    PrintStatus();
                    return 0;

                case "install-daemon":
                    DesktopIntegration.InstallAutostart(false);
                    return 0;

                case "uninstall-daemon":
                    DesktopIntegration.UninstallAutostart(false);
                    return 0;

                case "probe":
                    if (args.Length < 2) return 1;
                    {
                        var p = MediaTools.ProbeVideo(Path.GetFullPath(args[1]));
                        Console.WriteLine(ConfigStore.SerializeObject(p));
                        return 0;
                    }

                case "thumb":
                    if (args.Length < 3) return 1;
                    return MediaTools.CaptureVideoFrame(Path.GetFullPath(args[1]), Path.GetFullPath(args[2])) ? 0 : 1;

                default:
                    PrintUsage();
                    return 1;
            }
        }

        private static void PrintUsage()
        {
            Console.WriteLine("win-live-wallpaper - Windows Desktop & Lock Screen Live Wallpaper Engine");
            Console.WriteLine("Commands: daemon, set, set-desktop, set-lockscreen, set-audio, set-sound, mute, unmute, volume, stop, allow, sync-lockscreen, status, install-daemon, uninstall-daemon, probe, thumb");
        }

        private static int GetRunningPid()
        {
            try
            {
                if (!File.Exists(EnginePaths.PidFile)) return 0;
                string raw = File.ReadAllText(EnginePaths.PidFile, Encoding.UTF8).Trim();
                int pid;
                if (!int.TryParse(raw, out pid) || pid <= 0) return 0;
                var proc = Process.GetProcessById(pid);
                if (proc != null && !proc.HasExited)
                {
                    string pname = proc.ProcessName.ToLowerInvariant();
                    if (pname.Contains("win-live-wallpaper")) return pid;
                }
            }
            catch { }
            try { if (File.Exists(EnginePaths.PidFile)) File.Delete(EnginePaths.PidFile); } catch { }
            return 0;
        }

        private static void EnsureDaemonRunning()
        {
            if (GetRunningPid() > 0) return;

            string exe = EnginePaths.GetDaemonExecutablePath();
            if (!NativeMethods.LaunchDetached(exe, "daemon"))
            {
                var psi = new ProcessStartInfo
                {
                    FileName = exe,
                    Arguments = "daemon",
                    UseShellExecute = true,
                    WindowStyle = ProcessWindowStyle.Hidden
                };
                Process.Start(psi);
            }

            var sw = Stopwatch.StartNew();
            while (sw.ElapsedMilliseconds < 2500)
            {
                if (GetRunningPid() > 0) break;
                Thread.Sleep(50);
            }
        }

        private static int SetWallpaper(string rawPath, string rawThumbPath, bool keepLockScreen)
        {
            string sourcePath = Path.GetFullPath(rawPath);
            if (!File.Exists(sourcePath))
            {
                Console.Error.WriteLine("Error: Video file not found at " + sourcePath);
                return 1;
            }

            DesktopIntegration.SaveOriginalWallpapersIfNeeded();

            var cfg = ConfigStore.Load();
            cfg.videoGravity = "resizeAspectFill";
            cfg.videoPath = sourcePath;
            cfg.isEnabled = true;

            string thumbPath = !string.IsNullOrEmpty(rawThumbPath) ? Path.GetFullPath(rawThumbPath) : null;
            string lockImgPath = MediaTools.PrepareLockScreenFile();
            if (MediaTools.PrepareVideoStill(sourcePath, thumbPath, lockImgPath))
            {
                try { File.Copy(lockImgPath, EnginePaths.LockScreenImageFile, true); } catch { }
                // Only update static desktop wallpaper on initial start (avoids Explorer fade Z-order glitches on live switches)
                if (GetRunningPid() <= 0)
                {
                    DesktopIntegration.SetStaticDesktopWallpaper(lockImgPath);
                }

                if (!keepLockScreen)
                {
                    DesktopIntegration.SetWindowsLockScreenImage(lockImgPath);
                    cfg.lockScreenImage = lockImgPath;
                    cfg.lockScreenSource = sourcePath;
                    cfg.isLockScreenCustom = false;
                }
            }

            ConfigStore.Save(cfg);
            EnsureDaemonRunning();

            if (cfg.autostart)
            {
                DesktopIntegration.InstallAutostart(true);
            }

            Console.WriteLine("SUCCESS: Live wallpaper applied: " + Path.GetFileName(sourcePath));
            return 0;
        }

        private static int SetLockScreenWallpaper(string rawPath, string rawThumbPath)
        {
            string sourcePath = Path.GetFullPath(rawPath);
            if (!File.Exists(sourcePath))
            {
                Console.Error.WriteLine("Error: File not found at " + sourcePath);
                return 1;
            }

            DesktopIntegration.SaveOriginalWallpapersIfNeeded();

            string targetPath = MediaTools.PrepareLockScreenFile();
            string ext = Path.GetExtension(sourcePath).ToLowerInvariant();
            bool isVideo = (ext == ".mp4" || ext == ".mov" || ext == ".m4v" || ext == ".webm");
            bool ok = false;

            if (!isVideo)
            {
                try { File.Copy(sourcePath, targetPath, true); ok = true; } catch { }
            }
            else
            {
                string thumbPath = !string.IsNullOrEmpty(rawThumbPath) ? Path.GetFullPath(rawThumbPath) : null;
                ok = MediaTools.PrepareVideoStill(sourcePath, thumbPath, targetPath);
            }

            if (!ok || !File.Exists(targetPath))
            {
                Console.Error.WriteLine("Error: Failed to prepare lock screen image from " + sourcePath);
                return 1;
            }

            try { File.Copy(targetPath, EnginePaths.LockScreenImageFile, true); } catch { }
            DesktopIntegration.SetWindowsLockScreenImage(targetPath);

            var cfg = ConfigStore.Load();
            cfg.lockScreenImage = targetPath;
            cfg.lockScreenSource = sourcePath;
            cfg.isLockScreenCustom = true;
            ConfigStore.Save(cfg);

            Console.WriteLine("SUCCESS: Lock Screen wallpaper applied: " + Path.GetFileName(sourcePath));
            return 0;
        }

        private static int SyncLockScreen()
        {
            var cfg = ConfigStore.Load();
            string videoPath = (!string.IsNullOrEmpty(cfg.videoPath) && File.Exists(cfg.videoPath))
                ? cfg.videoPath
                : EnginePaths.CurrentVideoFile;
            if (string.IsNullOrEmpty(videoPath) || !File.Exists(videoPath))
            {
                Console.WriteLine("No active video found to sync.");
                return 0;
            }

            string targetPath = MediaTools.PrepareLockScreenFile();
            if (MediaTools.PrepareVideoStill(videoPath, null, targetPath))
            {
                try { File.Copy(targetPath, EnginePaths.LockScreenImageFile, true); } catch { }
                DesktopIntegration.SetWindowsLockScreenImage(targetPath);
                cfg.lockScreenImage = targetPath;
                cfg.lockScreenSource = videoPath;
                cfg.isLockScreenCustom = false;
                ConfigStore.Save(cfg);
                Console.WriteLine("SUCCESS: Lock screen synchronized with desktop.");
            }
            return 0;
        }

        private static int StopWallpaper()
        {
            var cfg = ConfigStore.Load();
            cfg.isEnabled = false;
            ConfigStore.Save(cfg);

            if (!string.IsNullOrEmpty(cfg.originalWallpaper) && File.Exists(cfg.originalWallpaper))
            {
                DesktopIntegration.SetStaticDesktopWallpaper(cfg.originalWallpaper);
            }
            if (!string.IsNullOrEmpty(cfg.originalLockScreen) && File.Exists(cfg.originalLockScreen))
            {
                DesktopIntegration.SetWindowsLockScreenImage(cfg.originalLockScreen);
            }

            DesktopIntegration.UninstallAutostart(true);

            int pid = GetRunningPid();
            if (pid > 0)
            {
                try
                {
                    var proc = Process.GetProcessById(pid);
                    proc.Kill();
                    proc.WaitForExit(1500);
                }
                catch { }
            }
            try { if (File.Exists(EnginePaths.PidFile)) File.Delete(EnginePaths.PidFile); } catch { }

            Console.WriteLine("Live wallpaper stopped and original desktop restored.");
            return 0;
        }

        private static int AllowWallpaper()
        {
            var cfg = ConfigStore.Load();
            string targetVideo = (!string.IsNullOrEmpty(cfg.videoPath) && File.Exists(cfg.videoPath))
                ? cfg.videoPath
                : EnginePaths.CurrentVideoFile;
            if (string.IsNullOrEmpty(targetVideo) || !File.Exists(targetVideo))
            {
                Console.Error.WriteLine("Error: No wallpaper selected yet. Apply a wallpaper first.");
                return 1;
            }

            cfg.videoPath = targetVideo;
            cfg.isEnabled = true;
            ConfigStore.Save(cfg);

            if (File.Exists(EnginePaths.LockScreenImageFile))
            {
                DesktopIntegration.SetStaticDesktopWallpaper(EnginePaths.LockScreenImageFile);
                DesktopIntegration.SetWindowsLockScreenImage(EnginePaths.LockScreenImageFile);
            }

            EnsureDaemonRunning();
            if (cfg.autostart)
            {
                DesktopIntegration.InstallAutostart(true);
            }

            Console.WriteLine("SUCCESS: Live wallpaper active on desktop & lock screen.");
            return 0;
        }

        private static void PrintStatus()
        {
            int pid = GetRunningPid();
            var cfg = ConfigStore.Load();
            bool isRunning = (pid > 0) && cfg.isEnabled;
            string activeVideo = (!string.IsNullOrEmpty(cfg.videoPath) && File.Exists(cfg.videoPath))
                ? cfg.videoPath
                : (File.Exists(EnginePaths.CurrentVideoFile) ? EnginePaths.CurrentVideoFile : "");
            bool hasVideo = !string.IsNullOrEmpty(activeVideo);
            string activeLockPath = File.Exists(cfg.lockScreenImage) ? cfg.lockScreenImage : EnginePaths.LockScreenImageFile;
            bool hasLock = File.Exists(activeLockPath);
            bool autostart = DesktopIntegration.IsAutostartEnabled();

            var displays = new List<Dictionary<string, object>>();
            foreach (var screen in WinForms.Screen.AllScreens)
            {
                displays.Add(new Dictionary<string, object>
                {
                    { "width", screen.Bounds.Width },
                    { "height", screen.Bounds.Height },
                    { "scale", 1 },
                    { "retinaWidth", screen.Bounds.Width },
                    { "retinaHeight", screen.Bounds.Height }
                });
            }

            var status = new Dictionary<string, object>
            {
                { "running", isRunning },
                { "pid", isRunning ? pid : 0 },
                { "isEnabled", cfg.isEnabled },
                { "isAllowed", true },
                { "currentVideo", (hasVideo && cfg.isEnabled) ? activeVideo : "" },
                { "lockScreenImage", (hasLock && cfg.isEnabled) ? activeLockPath : "" },
                { "lockScreenSource", cfg.lockScreenSource ?? "" },
                { "isLockScreenCustom", cfg.isLockScreenCustom },
                { "lockScreenSynced", (!cfg.isLockScreenCustom) && hasLock && cfg.isEnabled },
                { "lockScreenAnimated", false },
                { "originalWallpaper", cfg.originalWallpaper ?? "" },
                { "autostart", autostart },
                { "muted", cfg.isMuted },
                { "volume", cfg.volume },
                { "ambientAudioPath", cfg.ambientAudioPath ?? "" },
                { "videoGravity", cfg.videoGravity },
                { "displays", displays }
            };

            Console.WriteLine(ConfigStore.SerializeObject(status));
        }
    }
}
