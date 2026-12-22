"""Check the installed app on an isolated, freshly provisioned Android emulator."""
import re
import subprocess
import time
import xml.etree.ElementTree as ET
from pathlib import Path

def adb(*args):
    return subprocess.check_output(['adb',*map(str,args)],timeout=30)

def tap(node):
    l,t,r,b=map(int,re.findall(r'\d+',node.attrib['bounds']))
    adb('shell','input','tap',(l+r)//2,(t+b)//2)

def wait_for(text,screen):
    for _ in range(8):
        time.sleep(3)
        try:
            adb('shell','uiautomator','dump','/sdcard/tree.xml')
        except subprocess.CalledProcessError as error:
            if error.returncode != 137:raise
            continue
        raw=adb('exec-out','cat','/sdcard/tree.xml')
        Path('screens/'+screen+'.xml').write_bytes(raw)
        Path('screens/'+screen+'.png').write_bytes(adb('exec-out','screencap','-p'))
        root=ET.fromstring(raw)
        if b"Pixel Launcher isn" in raw:
            # The stock test image can show a launcher timeout during its first boot.
            btn=root.find(".//node[@text='Wait']")
            if btn is not None:
                tap(btn)
                continue
        if screen=='home':
            # A launcher timeout can consume the first tap during emulator startup.
            welcome=root.find(".//node[@text='Explore on my own']")
            if welcome is not None and welcome.get('package')=='org.dawnstitch':
                tap(welcome)
                continue
        for node in root.iter('node'):
            if node.get('package')=='org.dawnstitch' and text in (node.get('text','')+' '+node.get('content-desc','')):
                return node
    raise AssertionError('Missing app text: '+text)

tap(wait_for('Explore on my own','welcome'))
wait_for('New habit','home')
adb('shell','am','force-stop','org.dawnstitch')
adb('shell','am','start','-W','org.dawnstitch/.Main')
wait_for('New habit','reopened')
