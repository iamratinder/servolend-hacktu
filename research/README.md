# Credit risk research

`Final_Model.ipynb` and `credit_risk_dataset.csv` are historical training material, not part of the deployment. Serving uses only the two trusted artifacts in `apps/ml/artifacts`.

The notebook's final six features differ from the deployed encoder, and the notebook doesn't export both serving artifacts. The inference tests check compatibility with the previous deployment, not lending accuracy. Validate provenance, feature ordering, and evaluation on held-out data before using predictions for credit decisions.
