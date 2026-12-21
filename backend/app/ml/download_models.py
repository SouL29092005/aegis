from pathlib import Path
from urllib.request import urlopen

MODELS = {
    "face_detection_yunet_2023mar.onnx": "https://github.com/opencv/opencv_zoo/raw/refs/heads/main/models/face_detection_yunet/face_detection_yunet_2023mar.onnx",
    "face_recognition_sface_2021dec.onnx": "https://github.com/opencv/opencv_zoo/raw/refs/heads/main/models/face_recognition_sface/face_recognition_sface_2021dec.onnx",
}


def main() -> None:
    target = Path(__file__).resolve().parents[2] / "models"
    target.mkdir(parents=True, exist_ok=True)
    for filename, url in MODELS.items():
        destination = target / filename
        if destination.exists() and destination.stat().st_size > 1024:
            print(f"Already present: {destination}")
            continue
        print(f"Downloading {filename} from OpenCV Zoo...")
        with urlopen(url, timeout=60) as response:
            content = response.read(100 * 1024 * 1024 + 1)
        if len(content) <= 1024 or len(content) > 100 * 1024 * 1024:
            raise RuntimeError(f"Unexpected download size for {filename}: {len(content)} bytes")
        destination.write_bytes(content)
        print(f"Saved {destination} ({len(content):,} bytes)")


if __name__ == "__main__":
    main()
