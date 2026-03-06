from model import FraudDetector


def main() -> None:
  detector = FraudDetector()
  detector.train()
  print("Model trained on in-memory dataset.")


if __name__ == "__main__":
  main()

