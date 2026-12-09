async function operator(proxies = [], targetPlatform, context) {
  const iosPlatforms = ['egern', 'shadowrocket', 'loon', 'stash', 'surge', 'quantumult', 'qx', 'surgemac'];
  const isIOS = iosPlatforms.some(p => 
    targetPlatform && targetPlatform.toLowerCase().includes(p)
  );
  const fingerprint = isIOS ? 'ios' : 'chrome';
  
  console.log(`Platform: ${targetPlatform}, Fingerprint: ${fingerprint}`);
  
  proxies.forEach(server => {
    server['client-fingerprint'] = fingerprint;
  });
  return proxies;
}