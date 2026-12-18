// A computed offset as percent + px ("50%", "10px", "calc(100% - 10px)").
export function offsetParts(token) {
  let percent=0,px=0;
  for(const [,sign,number,unit] of token.matchAll(/([+-]?)\s*([\d.]+)(%|px)/g)){
    const value=(sign==='-'?-1:1)*Number(number);
    if(unit==='%')percent+=value;else px+=value;
  }
  return {percent,px};
}
