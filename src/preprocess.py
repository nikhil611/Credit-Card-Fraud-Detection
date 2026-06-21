import pandas as pd
from sklearn.model_selection import train_test_split
from imblearn.over_sampling import SMOTE


def load_data(path):
    df = pd.read_csv(path)
    df.drop_duplicates(inplace=True)
    return df


def get_features_target(df):
    X = df.drop('Class', axis=1)
    y = df['Class']
    return X, y


def split_data(X, y, test_size=0.2, random_state=42):
    return train_test_split(X, y, test_size=test_size, random_state=random_state, stratify=y)


def apply_smote(X_train, y_train, random_state=42):
    smote = SMOTE(random_state=random_state)
    return smote.fit_resample(X_train, y_train)


def get_dataset_stats(df):
    fraud_count = int(df['Class'].sum())
    total = len(df)
    return {
        'total': total,
        'fraud': fraud_count,
        'legitimate': total - fraud_count,
        'fraud_pct': round(fraud_count / total * 100, 3),
        'features': list(df.drop('Class', axis=1).columns)
    }
