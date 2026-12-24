# How the two models were taught

These are the scripts as they were run, on a 4-core processor without a graphics card. They expect a work folder with the downloaded data, so they are here as a record and a starting point, not as a one-click tool. No test photo was used for teaching.

| Step | Script |
|---|---|
| Get a random part of the [Polish shelf photos](https://huggingface.co/datasets/shelfwise-by-form/SKUs_on_shelves_PL) (CC BY 4.0) | `get.py` |
| Get 420 Open Images photos without goods, so the model learns what is not an item | `neg.py` |
| Draw 900 computer-made shelves with stacks, signs and empty places (teaching only) | `synth.py` |
| Teach the finder, first on real photos, then with the computer-made shelves added | `train.py` |
| Cut out single products, then teach the model that compares them | `crops.py`, `look.py` |
| Save the finder for the browser | `exp.py` |
| Run ready-made finders on the open photos for the comparison | `cand.py`, `deval.py` |
| Choose the settings on the open photos | `dump.py`, `tune.py`, `guse.py` |
