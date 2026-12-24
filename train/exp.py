import torch,sys,numpy as np,onnx,onnxruntime as ort,time
from transformers import AutoModelForObjectDetection as M
src,out=sys.argv[1:3]; torch.set_num_threads(2)
m=M.from_pretrained(src,**({} if 'ck/' in src else dict(num_labels=1,ignore_mismatched_sizes=True,num_queries=500))).eval()
class W(torch.nn.Module):
    def __init__(s): super().__init__(); s.m=m
    def forward(s,x): o=s.m(x); return o.logits[...,0],o.pred_boxes
x=torch.rand(1,3,640,640)
torch.onnx.export(W().eval(),(x,),out,input_names=['photo'],output_names=['logits','boxes'],opset_version=17,dynamo=False,do_constant_folding=True)
o=ort.InferenceSession(out,providers=['CPUExecutionProvider']); a=o.run(None,{'photo':x.numpy()}); 
with torch.no_grad(): b=W()(x)
print([float(np.abs(p-q.numpy()).max()) for p,q in zip(a,b)]); import os; print(os.path.getsize(out)/1e6)
