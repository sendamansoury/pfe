import json

notebook_path = r"C:\Users\user\OneDrive\Desktop\project pfe\lstm2.ipynb"

with open(notebook_path, "r", encoding="utf-8") as f:
    nb = json.load(f)

fixed = False
for cell in nb["cells"]:
    if cell["cell_type"] == "code":
        new_source = []
        for line in cell["source"]:
            if 'PRED_COL = "anomaly_lstm"' in line:
                line = 'PRED_COL = "is_anomaly_lstm"   # LSTM Autoencoder prediction column\n'
                fixed = True
            new_source.append(line)
        cell["source"] = new_source

if fixed:
    with open(notebook_path, "w", encoding="utf-8") as f:
        json.dump(nb, f, ensure_ascii=False, indent=1)
    print("Done: lstm2.ipynb updated successfully!")
else:
    print("Warning: PRED_COL line not found - no changes made.")
