"""Install the pinned sherpa-onnx Windows CUDA DLL overlay for local speech."""
import argparse
import hashlib
from pathlib import Path
import shutil
import tarfile
import tempfile
import urllib.request

VERSION = "1.13.8"
NAME = f"sherpa-onnx-v{VERSION}-cuda-13.x-cudnn-9.x-onnxruntime1.28.2-win-x64-cuda"
URL = f"https://github.com/k2-fsa/sherpa-onnx/releases/download/v{VERSION}/{NAME}.tar.bz2"
SHA256 = "1702e4a1ee68a07422469a7ec1d304a54b43a345ad888daf8e0b0257004a3273"
DLLS = (
    "cargs.dll",
    "onnxruntime.dll",
    "onnxruntime_providers_cuda.dll",
    "onnxruntime_providers_shared.dll",
    "sherpa-onnx-c-api.dll",
    "sherpa-onnx-cxx-api.dll",
)


def verify(archive):
    digest = hashlib.sha256()
    with archive.open("rb") as source:
        while chunk := source.read(1024 * 1024):
            digest.update(chunk)
    if digest.hexdigest() != SHA256:
        raise ValueError("CUDA archive checksum does not match the pinned sherpa-onnx release")


def install(runtime, archive):
    """Stage only the matching DLLs; the host applies them before native worker startup."""
    verify(archive)
    target = runtime / "cuda" / "lib"
    with tempfile.TemporaryDirectory(prefix="cuda-install-", dir=runtime) as temporary:
        stage = Path(temporary)
        with tarfile.open(archive, "r:bz2") as source:
            for name in DLLS:
                member = source.getmember(f"{NAME}/lib/{name}")
                if not member.isfile():
                    raise ValueError(f"CUDA archive has no regular file for {name}")
                content = source.extractfile(member)
                if content is None:
                    raise ValueError(f"CUDA archive cannot read {name}")
                with content, (stage / name).open("wb") as output:
                    shutil.copyfileobj(content, output)
        target.mkdir(parents=True, exist_ok=True)
        for name in DLLS:
            (stage / name).replace(target / name)
    print(f"CUDA runtime installed at {target}. Restart DeepSeek Harness before using local speech.")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("runtime", type=Path, help="VoiceMesh local speech runtime directory")
    parser.add_argument("--archive", type=Path, help="Use an already downloaded official archive")
    args = parser.parse_args()
    runtime = args.runtime.expanduser().resolve()
    runtime.mkdir(parents=True, exist_ok=True)
    if args.archive:
        install(runtime, args.archive.expanduser().resolve())
    else:
        with tempfile.TemporaryDirectory(prefix="cuda-download-") as temporary:
            archive = Path(temporary) / f"{NAME}.tar.bz2"
            print(f"Downloading {URL}", flush=True)
            with urllib.request.urlopen(URL, timeout=60) as response, archive.open("wb") as output:
                shutil.copyfileobj(response, output)
            install(runtime, archive)


if __name__ == "__main__":
    main()
