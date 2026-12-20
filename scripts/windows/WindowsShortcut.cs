using System;
using System.IO;
using System.Runtime.InteropServices;
using System.Runtime.InteropServices.ComTypes;
using System.Text;

namespace Dagile
{
    // Use the Unicode Shell API for both the .lnk filename and its contents.
    public sealed class WindowsShortcut
    {
        private readonly string path;
        public string TargetPath { get; set; }
        public string Arguments { get; set; }
        public string Description { get; set; }
        public string WorkingDirectory { get; set; }
        public string IconLocation { get; set; }

        public WindowsShortcut(string path)
        {
            this.path = path;
            if (!File.Exists(path)) return;

            var link = (IShellLinkW)new ShellLink();
            try
            {
                ((IPersistFile)link).Load(path, 0);
                var buffer = new StringBuilder(32768);
                link.GetPath(buffer, buffer.Capacity, IntPtr.Zero, 0);
                TargetPath = buffer.ToString();
                link.GetArguments(buffer, buffer.Capacity);
                Arguments = buffer.ToString();
                link.GetDescription(buffer, buffer.Capacity);
                Description = buffer.ToString();
                link.GetWorkingDirectory(buffer, buffer.Capacity);
                WorkingDirectory = buffer.ToString();
                int index;
                link.GetIconLocation(buffer, buffer.Capacity, out index);
                IconLocation = buffer.ToString();
            }
            finally { Marshal.ReleaseComObject(link); }
        }

        public void Save()
        {
            var link = (IShellLinkW)new ShellLink();
            try
            {
                link.SetPath(TargetPath);
                link.SetDescription(Description);
                if (Arguments != null) link.SetArguments(Arguments);
                if (WorkingDirectory != null) link.SetWorkingDirectory(WorkingDirectory);
                if (IconLocation != null) link.SetIconLocation(IconLocation, 0);
                ((IPersistFile)link).Save(path, true);
            }
            finally { Marshal.ReleaseComObject(link); }
        }
    }

    [ComImport, Guid("00021401-0000-0000-C000-000000000046")]
    internal class ShellLink { }

    // Method order follows IShellLinkW in shobjidl_core.h, including unused slots.
    [ComImport, Guid("000214F9-0000-0000-C000-000000000046")]
    [InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    internal interface IShellLinkW
    {
        void GetPath([Out, MarshalAs(UnmanagedType.LPWStr)] StringBuilder path, int size, IntPtr data, uint flags);
        void GetIDList(out IntPtr list);
        void SetIDList(IntPtr list);
        void GetDescription([Out, MarshalAs(UnmanagedType.LPWStr)] StringBuilder value, int size);
        void SetDescription([MarshalAs(UnmanagedType.LPWStr)] string value);
        void GetWorkingDirectory([Out, MarshalAs(UnmanagedType.LPWStr)] StringBuilder value, int size);
        void SetWorkingDirectory([MarshalAs(UnmanagedType.LPWStr)] string value);
        void GetArguments([Out, MarshalAs(UnmanagedType.LPWStr)] StringBuilder value, int size);
        void SetArguments([MarshalAs(UnmanagedType.LPWStr)] string value);
        void GetHotkey(out ushort key);
        void SetHotkey(ushort key);
        void GetShowCmd(out int command);
        void SetShowCmd(int command);
        void GetIconLocation([Out, MarshalAs(UnmanagedType.LPWStr)] StringBuilder path, int size, out int index);
        void SetIconLocation([MarshalAs(UnmanagedType.LPWStr)] string path, int index);
        void SetRelativePath([MarshalAs(UnmanagedType.LPWStr)] string path, uint reserved);
        void Resolve(IntPtr window, uint flags);
        void SetPath([MarshalAs(UnmanagedType.LPWStr)] string path);
    }
}
