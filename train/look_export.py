# Saves the comparing model for the browser.   look_export.py ck/look.pt look.onnx
import sys,torch,numpy as np,onnxruntime as ort
from look import Net
m=Net(); m.load_state_dict(torch.load(sys.argv[1])); m.eval(); x=torch.rand(3,3,96,96)
torch.onnx.export(m,(x,),sys.argv[2],input_names=['items'],output_names=['look'],dynamic_axes=dict(items={0:'n'},look={0:'n'}),opset_version=17,dynamo=False,do_constant_folding=True)
for n in (1,3): y=torch.rand(n,3,96,96); print(float(np.abs(ort.InferenceSession(sys.argv[2]).run(None,{'items':y.numpy()})[0]-m(y).detach().numpy()).max()))
