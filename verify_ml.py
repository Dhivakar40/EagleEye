from backend.ml_engine import SentinelML
import traceback
import os

try:
    print("Initializing ML...")
    ml = SentinelML()
    
    if not os.path.exists("model.joblib"):
        print("Training...")
        ml.train()
    else:
        print("Model exists. Skipping Training or Re-training force?")
        # Force retrain to be sure
        ml.train()
        
    print("Predicting...")
    ml.predict_all()
    print("Done.")

except Exception:
    traceback.print_exc()
