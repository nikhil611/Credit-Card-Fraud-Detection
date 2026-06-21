from sklearn.metrics import accuracy_score, precision_score, recall_score, f1_score, confusion_matrix
from sklearn.model_selection import StratifiedKFold, cross_val_score


def evaluate_model(model, X_test, y_test, X_train_res=None, y_train_res=None):
    y_pred = model.predict(X_test)

    metrics = {
        'test_accuracy': round(float(accuracy_score(y_test, y_pred)) * 100, 2),
        'precision':     round(float(precision_score(y_test, y_pred)) * 100, 2),
        'recall':        round(float(recall_score(y_test, y_pred)) * 100, 2),
        'f1_score':      round(float(f1_score(y_test, y_pred)) * 100, 2),
    }

    if X_train_res is not None and y_train_res is not None:
        train_pred = model.predict(X_train_res)
        metrics['train_accuracy'] = round(float(accuracy_score(y_train_res, train_pred)) * 100, 2)

    cm = confusion_matrix(y_test, y_pred)
    metrics['confusion_matrix'] = {
        'tn': int(cm[0][0]),
        'fp': int(cm[0][1]),
        'fn': int(cm[1][0]),
        'tp': int(cm[1][1])
    }

    return metrics


def cross_validate(model, X, y, n_splits=5):
    skf = StratifiedKFold(n_splits=n_splits, shuffle=True, random_state=42)
    cv_scores = cross_val_score(model, X, y, cv=skf, scoring='f1')
    return {
        'mean':   round(float(cv_scores.mean()) * 100, 2),
        'std':    round(float(cv_scores.std()) * 100, 2),
        'scores': [round(float(s) * 100, 2) for s in cv_scores]
    }
