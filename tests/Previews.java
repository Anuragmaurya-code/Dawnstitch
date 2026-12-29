import java.awt.*;
import java.awt.image.BufferedImage;
import java.io.File;
import javax.imageio.ImageIO;

/** Static fallback art for launcher pickers. Coordinates are in dp at 2x. */
class Previews {
    static final int BG=0x151f29, TILE=0x1d2935, WHITE=0xf4f7fb, SECONDARY=0xbac9d4,
        MINT=0x89e3bf, BLUE=0x92c7ff, LILAC=0xc7acff, RED=0xff9699;
    static BufferedImage image;
    static Graphics2D g;
    static File out;
    static void box(int x,int y,int w,int h,int r,int c){
        g.setColor(new Color(c));g.fillRoundRect(x,y,w,h,r,r);
    }
    static void label(String text,int x,int y,int size,int color,boolean bold){
        g.setColor(new Color(color));g.setFont(new Font("SansSerif",bold?Font.BOLD:Font.PLAIN,size));g.drawString(text,x,y);
    }
    static void begin(int w,int h){
        image=new BufferedImage(w*2,h*2,BufferedImage.TYPE_INT_ARGB);
        g=image.createGraphics();g.scale(2,2);
        g.setRenderingHint(RenderingHints.KEY_ANTIALIASING,RenderingHints.VALUE_ANTIALIAS_ON);
        g.setRenderingHint(RenderingHints.KEY_TEXT_ANTIALIASING,RenderingHints.VALUE_TEXT_ANTIALIAS_ON);
        box(0,0,w,h,45,BG);
    }
    static void save(String name) throws Exception{
        g.dispose();ImageIO.write(image,"png",new File(out,name+".png"));
    }
    static void check(int x,int y,int size,int color,boolean hit,boolean circle){
        int radius=circle?size:12;
        g.setStroke(new BasicStroke(1.6f,BasicStroke.CAP_ROUND,BasicStroke.JOIN_ROUND));
        if(hit){
            box(x,y,size,size,radius,color);g.setColor(new Color(BG));
            g.drawLine(x+size/4,y+size/2,x+size*2/5,y+size*2/3);
            g.drawLine(x+size*2/5,y+size*2/3,x+size*3/4,y+size/3);
        }else{
            g.setColor(new Color(color));g.drawRoundRect(x,y,size,size,radius,radius);
        }
    }
    static void head(String title,int width){
        label(title,16,31,15,WHITE,true);
        box(width-46,9,32,32,32,MINT);
        box(width-31,17,2,16,2,BG);box(width-38,24,16,2,2,BG);
    }
    static void task(String name,String time,int y,int width,int color,boolean list){
        if(list)box(48,y+55,width-62,1,0,0x293744);
        else box(8,y,width-16,54,26,color==RED?0x392e37:color==MINT?0x243940:0x283448);
        check(19,y+18,17,color,false,true);
        label(name,48,y+23,14,color==RED?RED:WHITE,false);
        label(time,48,y+41,12,SECONDARY,false);
    }
    static void habit(int y,boolean history,boolean measure){
        box(8,y,284,history?126:110,32,TILE);
        label(history?"Morning walk":measure?"Read":"Stretch",20,y+24,15,WHITE,true);
        label(measure?"Week   84 pages":"Streak  6 days",20,y+41,12,SECONDARY,false);
        if(measure){
            label("−",207,y+33,20,RED,false);box(239,y+9,40,36,14,0x334858);
            label("+5",248,y+32,16,MINT,true);
        }else check(242,y+9,35,MINT,true,false);
        if(history){
            for(int d=0;d<147;d++)box(46+d/7*10,y+51+d%7*10,8,8,3,(d*13%17)<10?MINT:0x31404e);
            return;
        }
        for(int i=0;i<7;i++){
            int x=21+i*39;
            label(new String[]{"Mon","Tue","Wed","Thu","Fri","Sat","Sun"}[i],x,y+65,11,SECONDARY,false);
            boolean hit=i!=0&&(!measure||i<5);
            if(measure){
                box(x,y+72,25,25,12,hit?MINT:0x344759);label(hit?"18":"4",x+5,y+89,12,hit?BG:WHITE,false);
            }else check(x,y+72,25,hit?MINT:0x425361,hit,false);
        }
    }
    public static void main(String[] args)throws Exception{
        out=new File(args[0],"drawable-nodpi");out.mkdirs();
        begin(300,232);head("All lists  ▾",300);
        task("Renew library card","Today",48,300,BLUE,true);
        task("Plan the weekend","Tomorrow",105,300,MINT,true);
        task("Design review","Fri, 8 Jan",162,300,LILAC,true);save("lists_preview");
        begin(190,286);head("Tue 5",190);
        task("Morning walk","7:00 – 7:30 am",51,190,MINT,false);
        task("Reading","8:00 – 8:30 pm",112,190,BLUE,false);
        label("Wed, 6 Jan",15,196,13,WHITE,true);
        task("Study","9:00 – 9:30 am",213,190,LILAC,false);save("schedule_preview");
        begin(300,306);head("Today  ▾",300);label("Today · 2/4 done",14,73,13,MINT,true);
        box(14,86,272,5,5,0x394954);box(14,86,136,5,5,MINT);
        label("Needs attention · 1",14,118,13,WHITE,true);
        task("Laundry","Mon, 4 Jan",132,300,RED,false);
        label("Habits · 1",14,215,13,WHITE,true);
        task("Read","3 / 7 this week",229,300,MINT,false);
        box(48,276,225,4,4,0x41515d);box(48,276,96,4,4,MINT);save("dashboard_preview");
        begin(300,126);habit(8,false,false);save("habits");
        begin(300,126);habit(8,false,true);save("progress");
        begin(300,142);habit(8,true,false);save("history");
    }
}
