"""
FraudGuard AI — One-command startup.
  python start.py           → trains model if needed, then starts server
  python start.py --train   → force retrain, then start server
"""
import os
import sys

ROOT        = os.path.dirname(os.path.abspath(__file__))
MODEL_PATH  = os.path.join(ROOT, 'models', 'fraud_model.pkl')
FORCE_TRAIN = '--train' in sys.argv


def main():
    if FORCE_TRAIN or not os.path.exists(MODEL_PATH):
        print('Training model (this takes a few minutes)...\n')
        from src.train import train
        train()
    else:
        print('Existing model found. Skipping training. (Use --train to retrain)\n')

    from src.api import app, load_model
    load_model()
    print('  Open http://localhost:5000 in your browser\n')
    app.run(debug=False, port=5000, host='0.0.0.0')


if __name__ == '__main__':
    main()
