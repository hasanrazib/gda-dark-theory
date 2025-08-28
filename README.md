# gda-dark-visualization

## To run the web app
### Prerequisites
- Node.js `v22.12.0`
### Instruction
- Go into `dark-vis-ts`
- On first time run `npm install` (you will need Node.js)
- To start the local dev server run `npm run dev`
- `.csv` files go into `/public` folder, so the web app can find them

## Setting up python environment for notebooks
- (I use venv personally) https://realpython.com/python-virtual-environments-a-primer/#how-do-you-enable-a-venv-in-your-ide
- Install needed dependencies: `pip install -r notebooks/requirements.txt`
- Update dependencies from your installed ones: `pip freeze > notebooks/requirements.txt`