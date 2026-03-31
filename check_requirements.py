import sys
import platform

print("=" * 50)
print("SYSTEM INFORMATION")
print("=" * 50)
print(f"Python Version: {sys.version}")
print(f"Platform: {platform.platform()}")
print(f"Architecture: {platform.machine()}")
print(f"Python Executable: {sys.executable}")
print()

print("=" * 50)
print("CHECKING REQUIRED PACKAGES")
print("=" * 50)

requirements = {
    'librosa': '0.10.1',
    'numpy': '1.24.3',
    'fastapi': '0.109.0',
    'uvicorn': '0.27.0',
    'python-multipart': '0.0.6',
    'scipy': '1.11.4',
    'scikit-learn': '1.3.2'
}

installed = []
missing = []

for package, required_version in requirements.items():
    try:
        pkg = __import__(package.replace('-', '_'))
        version = getattr(pkg, '__version__', 'unknown')
        installed.append(f"✓ {package} (installed: {version}, required: {required_version})")
    except ImportError:
        missing.append(f"✗ {package} (required: {required_version})")

if installed:
    print("\nInstalled packages:")
    for pkg in installed:
        print(f"  {pkg}")

if missing:
    print("\nMissing packages:")
    for pkg in missing:
        print(f"  {pkg}")
else:
    print("\n✓ All required packages are installed!")

print()
print("=" * 50)
print("COMPATIBILITY CHECK")
print("=" * 50)

# Check Python version compatibility
py_version = sys.version_info
if py_version >= (3, 8) and py_version < (3, 13):
    print(f"✓ Python {py_version.major}.{py_version.minor} is compatible")
else:
    print(f"⚠ Python {py_version.major}.{py_version.minor} may have compatibility issues")
    print("  Recommended: Python 3.8 - 3.12")

# Check if running on Windows
if platform.system() == "Windows":
    print("✓ Windows detected - compatible")
else:
    print(f"✓ {platform.system()} detected - compatible")
