# Datasets

This folder is **git-ignored** (except this file). Survey microdata must not be committed.

Place the 2018 Gambia Labour Force Survey file here as `LFS_Final.dta`
(≈57,799 records, ≈300 variables according to the project specification).
The data is distributed by the Gambia Bureau of Statistics (GBoS); obtain it
under their terms of use, together with the codebook and questionnaire.

Then:

```bash
cd apps/ml
python -m training.explore_lfs datasets/LFS_Final.dta --search age sex lga district educ status employ
cp training/lfs_mapping.example.json training/lfs_mapping.json   # fill every TODO from the inventory + codebook
python -m training.train_employment_model
```
