"""Bundles ../data into data.js so the game also runs when index.html is opened as a plain file.
Run after every change in data/:  python3 game/build_data.py"""
import json, glob, os
H = os.path.dirname(os.path.abspath(__file__)); D = os.path.join(H, "..", "data")
L = lambda p: json.load(open(os.path.join(D, p)))
out = {"cards": [json.load(open(f)) for f in sorted(glob.glob(os.path.join(D, "cards", "*.json")))],
       "arguments": [json.load(open(f)) for f in sorted(glob.glob(os.path.join(D, "arguments", "*.json")))],
       "taxonomy": L("taxonomy.json")["includes"], "principles": L("principles.json")["applies"], "topics": L("topics.json"),
       "surveys": L("surveys.json")["surveys"]}
open(os.path.join(H, "data.js"), "w").write("window.WV_DATA = " + json.dumps(out, indent=1) + ";\n")
print("wrote game/data.js with", len(out["cards"]), "cards and", len(out["arguments"]), "arguments")
